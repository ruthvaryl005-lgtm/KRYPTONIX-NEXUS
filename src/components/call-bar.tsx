"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/client";

type Signal = { id: number; thread_id: number; call_id: string; sender_id: string; kind: "offer" | "answer" | "end"; video: boolean; sdp: string | null };
type Call = { id: string; thread: number; video: boolean; phase: "calling" | "ringing" | "live"; offer?: string };

const TABLE = "nexus_call_signals";
const ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];
// Optional relay, needed on some mobile networks.
if (process.env.NEXT_PUBLIC_TURN_URL)
  ICE.push({
    urls: process.env.NEXT_PUBLIC_TURN_URL,
    username: process.env.NEXT_PUBLIC_TURN_USERNAME,
    credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
  });

// Waits for network addresses so that one message carries the whole description.
function gathered(pc: RTCPeerConnection) {
  return new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const timer = setTimeout(resolve, 4000);
    pc.addEventListener("icegatheringstatechange", () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(timer);
        resolve();
      }
    });
  });
}

export function CallBar({ threadId }: { threadId: number | null }) {
  const [call, setCall] = useState<Call | null>(null);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const callRef = useRef<Call | null>(null);
  const peer = useRef<RTCPeerConnection | null>(null);
  const local = useRef<MediaStream | null>(null);
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const remote = useRef<MediaStream | null>(null);

  function update(next: Call | null) {
    callRef.current = next;
    setCall(next);
  }

  function isCurrent(id: string) {
    return callRef.current?.id === id;
  }

  function close() {
    local.current?.getTracks().forEach((t) => t.stop());
    peer.current?.close();
    local.current = null;
    remote.current = null;
    peer.current = null;
    setMuted(false);
    update(null);
  }

  async function send(c: Call, kind: Signal["kind"], sdp?: string) {
    const { error } = await createClient().from(TABLE)
      .insert({ thread_id: c.thread, call_id: c.id, kind, video: c.video, sdp: sdp ?? null });
    if (error) throw new Error(error.code === "23505" ? "Someone else already answered." : "Could not reach the call service.");
  }

  function hangUp() {
    const current = callRef.current;
    if (current) send(current, "end").catch(() => {});
    close();
  }

  async function connect(c: Call) {
    const stream = await navigator.mediaDevices
      .getUserMedia({ audio: true, video: c.video ? { facingMode: "user" } : false })
      .catch(() => {
        throw new Error(c.video ? "Allow the camera and microphone to call." : "Allow the microphone to call.");
      });
    // The call may have been cancelled while the permission prompt was open.
    if (!isCurrent(c.id)) {
      stream.getTracks().forEach((t) => t.stop());
      return null;
    }
    local.current = stream;
    const pc = new RTCPeerConnection({ iceServers: ICE });
    peer.current = pc;
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.ontrack = (e) => {
      remote.current = e.streams[0];
      if (remoteVideo.current) remoteVideo.current.srcObject = e.streams[0];
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") {
        setError("The call could not connect on this network.");
        hangUp();
      }
    };
    if (localVideo.current) localVideo.current.srcObject = stream;
    return pc;
  }

  async function start(video: boolean) {
    if (threadId === null || callRef.current) return;
    const c: Call = { id: crypto.randomUUID(), thread: threadId, video, phase: "calling" };
    setError("");
    update(c);
    try {
      const pc = await connect(c);
      if (!pc) return;
      await pc.setLocalDescription(await pc.createOffer());
      await gathered(pc);
      if (!isCurrent(c.id)) return;
      // Old signals hold network addresses, so clear this user's previous ones.
      await createClient().from(TABLE).delete().lt("created_at", new Date(Date.now() - 3600000).toISOString());
      await send(c, "offer", pc.localDescription!.sdp);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the call.");
      close();
    }
  }

  async function answer() {
    const c = callRef.current;
    if (!c?.offer) return;
    const live: Call = { ...c, phase: "live" };
    update(live);
    try {
      const pc = await connect(live);
      if (!pc) return;
      await pc.setRemoteDescription({ type: "offer", sdp: c.offer });
      await pc.setLocalDescription(await pc.createAnswer());
      await gathered(pc);
      if (!isCurrent(c.id)) return;
      await send(live, "answer", pc.localDescription!.sdp);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not answer the call.");
      close();
    }
  }

  // Attach streams once the video elements are on screen.
  useEffect(() => {
    if (localVideo.current && local.current) localVideo.current.srcObject = local.current;
    if (remoteVideo.current && remote.current) remoteVideo.current.srcObject = remote.current;
  }, [call]);

  useEffect(() => {
    const db = createClient();
    let stopped = false;
    let me = "";
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      me ||= (await db.auth.getUser()).data.user?.id ?? "";
      const { data } = await db.from(TABLE).select("*")
        .gte("created_at", new Date(Date.now() - 60000).toISOString()).order("id");
      if (stopped) return;
      const rows = (data ?? []) as Signal[];
      const current = callRef.current;
      if (current) {
        const mine = rows.filter((r) => r.call_id === current.id);
        if (mine.some((r) => r.kind === "end" && r.sender_id !== me)) close();
        else {
          const reply = mine.find((r) => r.kind === "answer" && r.sender_id !== me);
          if (reply?.sdp && current.phase === "calling" && peer.current) {
            update({ ...current, phase: "live" });
            await peer.current.setRemoteDescription({ type: "answer", sdp: reply.sdp }).catch(() => hangUp());
          } else if (current.phase === "ringing" && mine.some((r) => r.kind !== "offer")) close();
        }
      } else if (me) {
        const offer = rows.find((r) => r.kind === "offer" && r.sender_id !== me &&
          !rows.some((o) => o.call_id === r.call_id && o.kind !== "offer"));
        if (offer?.sdp) update({ id: offer.call_id, thread: offer.thread_id, video: offer.video, phase: "ringing", offer: offer.sdp });
      }
      if (!stopped) timer = setTimeout(poll, callRef.current ? 2000 : 4000);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
      hangUp();
    };
    // The handlers only touch refs, so one poller lasts for the life of the page.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!call || call.phase === "live") return;
    const timer = setTimeout(() => {
      if (callRef.current?.phase === "calling") setError("No answer.");
      hangUp();
    }, 45000);
    return () => clearTimeout(timer);
  }, [call?.id, call?.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const button = "rounded-full border px-4 py-2 text-sm font-semibold";
  return (
    <div className="mb-2">
      {threadId !== null && !call && (
        <div className="flex gap-2">
          <button type="button" onClick={() => start(false)} className={`${button} border-amber-400/50 text-amber-200`}>Voice call</button>
          <button type="button" onClick={() => start(true)} className={`${button} border-amber-400/50 text-amber-200`}>Video call</button>
        </div>
      )}
      {error && <p className="mt-1 text-sm text-red-300">{error}</p>}
      {call && createPortal(
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-[#07060a]/95 p-4">
          <p className="text-lg text-amber-100">
            {call.phase === "ringing" ? `Incoming ${call.video ? "video" : "voice"} call` : call.phase === "calling" ? "Calling..." : "On a call"}
          </p>
          <video ref={remoteVideo} autoPlay playsInline className={call.video ? "max-h-[55vh] w-full max-w-lg rounded-2xl bg-black" : "h-0 w-0"} />
          {call.video && <video ref={localVideo} autoPlay playsInline muted className="h-28 rounded-xl bg-black" />}
          <div className="flex gap-3">
            {call.phase === "ringing" && <button type="button" onClick={answer} className={`${button} border-emerald-400 bg-emerald-600 text-white`}>Answer</button>}
            {call.phase !== "ringing" && (
              <button type="button" className={`${button} border-white/30 text-white`} onClick={() => {
                local.current?.getAudioTracks().forEach((t) => (t.enabled = muted));
                setMuted(!muted);
              }}>
                {muted ? "Unmute" : "Mute"}
              </button>
            )}
            <button type="button" onClick={hangUp} className={`${button} border-red-400 bg-red-600 text-white`}>
              {call.phase === "ringing" ? "Decline" : "End"}
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
