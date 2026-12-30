"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CallBar } from "@/components/call-bar";

export type ChatThreadItem = {
  id: number;
  title: string;
  subtitle?: string | null;
  unreadCount?: number;
  updatedAt?: string;
};

export type ChatEntry = {
  id: number | string;
  threadId: number;
  sender: string;
  role: "self" | "person" | "member" | "system";
  body: string;
  createdAt?: string;
  status?: "sending" | "sent" | "delivered";
  shout?: boolean;
  mediaUrl?: string | null;
  mediaType?: string | null;
};

function formatTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

function cleanAiText(raw: string): string {
  return raw
    .split("\n")
    .map((line) => line.replace(/^[#>*\s-]+/g, "").replace(/[*#`~]+/g, "").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function NexusChatsPanel({
  initialThreadId = null,
  developerLabel = "Built by Ruth",
}: {
  initialThreadId?: number | null;
  developerLabel?: string;
}) {
  const [threads, setThreads] = useState<ChatThreadItem[]>([]);
  const [copiedReplyId, setCopiedReplyId] = useState<string | number | null>(null);
  const [activeId, setActiveId] = useState<number | null>(initialThreadId);
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [draft, setDraft] = useState("");
  const [shoutMode, setShoutMode] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeId) ?? null,
    [threads, activeId]
  );

  const loadMessages = useCallback(async (threadId: number) => {
    setLoadingMessages(true);
    setError(null);
    try {
      const res = await fetch(`/api/chats/${threadId}/messages`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load conversation.");
        return;
      }
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, unreadCount: 0 } : t))
      );
    } catch {
      setError("Network error while loading messages.");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const loadThreads = useCallback(
    async (selectId?: number | null) => {
      setLoadingThreads(true);
      setError(null);
      try {
        const res = await fetch("/api/chats", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not load chat rooms.");
          return;
        }
        const list: ChatThreadItem[] = Array.isArray(data.threads)
          ? data.threads
          : [];
        setThreads(list);

        const targetId = selectId ?? activeId ?? list[0]?.id ?? null;
        if (targetId !== null) {
          setActiveId(targetId);
          await loadMessages(targetId);
        }
      } catch {
        setError("Network error while loading threads.");
      } finally {
        setLoadingThreads(false);
      }
    },
    [activeId, loadMessages]
  );

  useEffect(() => {
    loadThreads(initialThreadId);
  }, [initialThreadId, loadThreads]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId]);

  // Fetch new messages every few seconds so replies appear without tapping Sync.
  useEffect(() => {
    if (activeId === null) return;
    let stopped = false;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`/api/chats/${activeId}/messages`, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const data = await res.json();
        const incoming: ChatEntry[] = data.messages ?? [];
        setMessages((prev) => {
          const known = new Set(prev.map((m) => m.id));
          const added = incoming.filter((m) => m.threadId === activeId && !known.has(m.id));
          // Keep existing entries so audio and video do not restart.
          if (!added.length || prev.some((m) => m.status === "sending")) return prev;
          return [...prev, ...added];
        });
      } catch {
        // Try again on the next tick.
      }
    }, 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [activeId]);

  async function addPerson() {
    if (activeId === null) return;
    const email = window.prompt("Email of the person to add to this room");
    if (!email?.trim()) return;
    setError(null);
    try {
      const res = await fetch(`/api/chats/${activeId}/people`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Could not add that person.");
      window.alert(`${email.trim()} can now see and reply in this room.`);
    } catch {
      setError("Network error adding that person.");
    }
  }

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || creatingRoom) return;

    setCreatingRoom(true);
    setError(null);
    try {
      const res = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create room.");
        return;
      }
      const created: ChatThreadItem = data.thread ?? data;
      setNewTitle("");
      setDrawerOpen(false);
      await loadThreads(created.id);
    } catch {
      setError("Network error creating chat room.");
    } finally {
      setCreatingRoom(false);
    }
  }

  const [mediaUploading, setMediaUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  async function sendMediaMessage(kind: "video" | "audio", blobOrFile: File | Blob) {
    setMediaUploading(true);
    setError(null);
    let targetThreadId = activeId;
    try {
      if (targetThreadId === null) {
        const roomRes = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: kind === "video" ? "Video Clip" : "Voice Note" }),
        });
        const roomData = await roomRes.json();
        if (!roomRes.ok) {
          setError(roomData.error || "Could not start chat room.");
          return;
        }
        targetThreadId = (roomData.thread ?? roomData).id;
        setActiveId(targetThreadId);
      }

      if (blobOrFile.size > 50 * 1024 * 1024) {
        setError("That file is over 50 MB. Choose a shorter clip.");
        return;
      }
      const caption = shoutMode ? draft.trim().toUpperCase() : draft.trim();
      const supabase = createClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        setError("Please sign in again to upload.");
        return;
      }
      const contentType =
        blobOrFile.type.split(";")[0] || (kind === "video" ? "video/mp4" : "audio/webm");
      const mediaPath = `${auth.user.id}/${crypto.randomUUID()}`;
      const upload = await supabase.storage
        .from("nexus-chat-media")
        .upload(mediaPath, blobOrFile, { contentType, upsert: false });
      if (upload.error) {
        setError(`Upload failed: ${upload.error.message}`);
        return;
      }

      const res = await fetch(`/api/chats/${targetThreadId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: caption, mediaPath }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send media message.");
        return;
      }
      setDraft("");
      if (data?.message) {
        setMessages((prev) =>
          [...prev, data.message, ...(data.assistant ? [data.assistant] : [])]
        );
      }
    } catch (err: any) {
      setError(err?.message || "Media upload failed.");
    } finally {
      setMediaUploading(false);
    }
  }

  async function handleVideoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await sendMediaMessage("video", file);
  }

  async function toggleVoiceNote() {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void sendMediaMessage("audio", blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch (err: any) {
      setError(err?.message || "Microphone access denied.");
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const rawText = draft.trim();
    if (!rawText || sending) return;

    const text = shoutMode ? rawText.toUpperCase() : rawText;

    setSending(true);
    setError(null);
    setDraft("");

    let targetThreadId = activeId;
    const optimisticId = `tmp-${Date.now()}`;

    try {
      if (targetThreadId === null) {
        const roomRes = await fetch("/api/chats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: rawText.slice(0, 40) }),
        });
        const roomData = await roomRes.json();
        if (!roomRes.ok) {
          setError(roomData.error || "Could not start chat room.");
          setDraft(rawText);
          return;
        }
        targetThreadId = (roomData.thread ?? roomData).id;
        setActiveId(targetThreadId);
      }

      const optimistic: ChatEntry = {
        id: optimisticId,
        threadId: targetThreadId!,
        sender: "You",
        role: "self",
        body: text,
        createdAt: new Date().toISOString(),
        status: "sending",
        shout: shoutMode,
      };
      setMessages((prev) => [...prev, optimistic]);

      const res = await fetch(`/api/chats/${targetThreadId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text, sender: "You" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setError(data.error || "Message failed to send.");
        setDraft(rawText);
        return;
      }

      const saved: ChatEntry = data.message ?? data;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === optimisticId ? { ...saved, status: "sent", shout: shoutMode } : m
        )
      );
      if (data.assistant) setMessages((prev) => [...prev, data.assistant]);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId
            ? { ...t, updatedAt: new Date().toISOString(), unreadCount: 0 }
            : t
        )
      );
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setError("Network error sending message.");
      setDraft(rawText);
    } finally {
      setSending(false);
    }
  }

  const handleCopyAiReply = async (key: string | number, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedReplyId(key);
      window.setTimeout(() => {
        setCopiedReplyId((curr) => (curr === key ? null : curr));
      }, 1500);
    } catch {
      setCopiedReplyId(null);
    }
  };

  return (
    <div className="relative flex h-[calc(100dvh-5.5rem)] min-h-[540px] w-full overflow-hidden rounded-3xl border border-[#C89B3C]/35 bg-[radial-gradient(ellipse_at_top,_#261733_0%,_#120c18_52%,_#09070c_100%)] text-slate-100 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
      {/* Desktop / Tablet Thread Rail */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-[#C89B3C]/20 bg-[#0d0913]/80 backdrop-blur-xl md:flex">
        <div className="border-b border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E8C97A]">
                Nexus Rooms
              </p>
              <h2 className="mt-0.5 text-base font-bold text-white">Chats</h2>
            </div>
            <span className="rounded-full border border-[#C89B3C]/35 bg-[#C89B3C]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#E8C97A]">
              {threads.length}
            </span>
          </div>

          <form onSubmit={handleCreateThread} className="mt-3 flex gap-1.5">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="New room name..."
              className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#161020] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#E8C97A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={creatingRoom}
              className="rounded-xl bg-gradient-to-b from-[#E8C97A] via-[#C89B3C] to-[#8A621E] px-3 py-2 text-xs font-bold text-[#120E18] disabled:opacity-50"
            >
              +
            </button>
          </form>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
          {loadingThreads ? (
            <div className="space-y-2 p-2">
              <div className="h-14 animate-pulse rounded-2xl bg-white/5" />
              <div className="h-14 animate-pulse rounded-2xl bg-white/5" />
            </div>
          ) : threads.length === 0 ? (
            <p className="p-3 text-xs text-white/50">
              No rooms yet. Create one above or send your first message.
            </p>
          ) : (
            threads.map((t) => {
              const active = t.id === activeId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveId(t.id);
                    loadMessages(t.id);
                  }}
                  className={[
                    "w-full rounded-2xl border px-3.5 py-3 text-left transition",
                    active
                      ? "border-[#E8C97A]/70 bg-gradient-to-r from-[#C89B3C]/20 via-[#2a1936]/80 to-transparent shadow-[0_0_24px_rgba(200,155,60,0.14)]"
                      : "border-transparent bg-white/[0.02] hover:border-white/10 hover:bg-white/[0.05]",
                  ].join(" ")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-white">
                      {t.title}
                    </span>
                    {t.unreadCount ? (
                      <span className="rounded-full bg-[#E8C97A] px-1.5 py-0.5 text-[10px] font-bold text-[#120E18]">
                        {t.unreadCount}
                      </span>
                    ) : null}
                  </div>
                  {t.subtitle ? (
                    <p className="mt-0.5 truncate text-xs text-white/50">
                      {t.subtitle}
                    </p>
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-white/10 px-4 py-2.5 text-[11px] text-[#E8C97A]/80">
          {developerLabel} · Kryptonix-Nexus
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="flex w-80 max-w-[85vw] flex-col border-r border-[#C89B3C]/35 bg-[#110b18] p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="text-sm font-bold tracking-wide text-[#E8C97A]">
                CONVERSATIONS
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white/80"
              >
                Close
              </button>
            </div>
            <form onSubmit={handleCreateThread} className="mt-3 flex gap-2">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New chat title..."
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#191124] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#E8C97A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={creatingRoom}
                className="rounded-xl bg-gradient-to-b from-[#E8C97A] via-[#C89B3C] to-[#8A621E] px-3.5 py-2 text-xs font-bold text-[#120E18]"
              >
                Create
              </button>
            </form>
            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
              {threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveId(t.id);
                    loadMessages(t.id);
                    setDrawerOpen(false);
                  }}
                  className={[
                    "w-full rounded-2xl border px-3.5 py-3 text-left text-sm",
                    t.id === activeId
                      ? "border-[#E8C97A]/70 bg-[#C89B3C]/20 font-semibold text-white"
                      : "border-white/10 bg-white/[0.03] text-white/80",
                  ].join(" ")}
                >
                  {t.title}
                </button>
              ))}
            </div>
            <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-[#E8C97A]/80">
              {developerLabel}
            </div>
          </div>
          <button
            type="button"
            aria-label="Close drawer"
            onClick={() => setDrawerOpen(false)}
            className="flex-1 bg-black/60 backdrop-blur-[2px]"
          />
        </div>
      )}

      {/* Main Conversation Stage */}
      <section className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[#C89B3C]/20 bg-[#120c19]/85 px-4 py-3 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#C89B3C]/40 bg-[#1c1328] px-3 text-xs font-semibold text-[#E8C97A] md:hidden"
            >
              <span>Rooms</span>
              <span className="rounded-full bg-[#E8C97A]/20 px-1.5 text-[10px]">
                {threads.length}
              </span>
            </button>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E8C97A]/50 bg-gradient-to-br from-[#E8C97A]/25 via-[#C89B3C]/15 to-transparent text-sm font-bold text-[#E8C97A] shadow-[0_0_20px_rgba(200,155,60,0.2)]">
              {(activeThread?.title || "NX").slice(0, 2).toUpperCase()}
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-white sm:text-base">
                {activeThread?.title || "Select or start a chat"}
              </h1>
              <p className="flex items-center gap-1.5 text-[11px] text-white/55">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <span className="truncate">
                  Live thread · {developerLabel}
                </span>
              </p>
            </div>
          </div>

          {activeId !== null && (
            <button
              type="button"
              onClick={addPerson}
              className="shrink-0 rounded-xl border border-[#C89B3C]/40 px-3 py-1.5 text-xs font-medium text-[#E8C97A]"
            >
              Add person
            </button>
          )}
          {activeId !== null && (
            <button
              type="button"
              onClick={() => loadMessages(activeId)}
              className="shrink-0 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-white/80 hover:border-[#E8C97A]/50 hover:text-[#E8C97A]"
            >
              Sync
            </button>
          )}
        </header>
        <div className="px-4 pt-2">
          <CallBar threadId={activeId} />
        </div>

        {/* Message Stream */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {loadingMessages ? (
            <div className="space-y-3">
              <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-white/[0.05]" />
              <div className="ml-auto h-14 w-1/2 animate-pulse rounded-2xl bg-[#C89B3C]/15" />
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto mt-12 max-w-sm rounded-3xl border border-[#C89B3C]/25 bg-[#140d1d]/80 p-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E8C97A]">
                Clean Slate
              </p>
              <p className="mt-2 text-sm text-white/75">
                Send a message to kick off this conversation. No AI prompts or
                stock tables attached.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isSelf = m.role === "self";
              const isShout = isSelf && (m.shout || m.body === m.body.toUpperCase());
              return (
                <div
                  key={m.id}
                  className={[
                    "flex flex-col",
                    isSelf ? "items-end" : "items-start",
                  ].join(" ")}
                >
                    {isSelf ? (
                      <div
                        className={[
                          "max-w-[82%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm leading-relaxed shadow-lg sm:max-w-[70%] nexus-sent-rainbow text-white",
                          isShout ? "nexus-sent-rainbow--shout" : "",
                        ].join(" ")}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        {m.mediaUrl && m.mediaType?.startsWith("audio/") && (
                          <audio controls src={m.mediaUrl} className="mt-2 max-w-full" />
                        )}
                        {m.mediaUrl && m.mediaType?.startsWith("video/") && (
                          <video controls playsInline src={m.mediaUrl} className="mt-2 max-w-full rounded-xl" />
                        )}
                      </div>
                    ) : m.role === "person" ? (
                      <div className="max-w-[82%] rounded-2xl rounded-bl-sm border border-white/15 bg-[#1c1328] px-4 py-2.5 text-sm text-white sm:max-w-[70%]">
                        <p className="mb-1 text-[10px] font-semibold text-[#E8C97A]">{m.sender}</p>
                        <p className="whitespace-pre-wrap break-words">{m.body}</p>
                        {m.mediaUrl && m.mediaType?.startsWith("audio/") && (
                          <audio controls src={m.mediaUrl} className="mt-2 max-w-full" />
                        )}
                        {m.mediaUrl && m.mediaType?.startsWith("video/") && (
                          <video controls playsInline src={m.mediaUrl} className="mt-2 max-w-full rounded-xl" />
                        )}
                      </div>
                    ) : (
                      <div className="nexus-ai-decorated-frame w-full max-w-[92%] sm:max-w-[78%]">
                        <div
                          className="nexus-ai-decorated-inner p-4 text-[15.5px] leading-relaxed text-[#F8F1DC]"
                          style={{
                            fontFamily: '"Times New Roman", Times, Georgia, serif',
                            fontWeight: 700,
                            fontSynthesisWeight: "none",
                          }}
                        >
                          <div className="nexus-ai-ui-label mb-2 flex items-center justify-between border-b border-[#E8C97A]/25 pb-1.5">
                            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E8C97A]">
                              ● KRYPTONIX AI
                            </span>
                            <div className="flex items-center gap-2"><button type="button" onClick={() => handleCopyAiReply(m.id ?? m.createdAt, cleanAiText(m.body))} className="rounded border border-[#E8C97A]/40 bg-black/30 px-1.5 py-0.5 text-[10px] font-medium text-[#E8C97A] hover:bg-[#E8C97A]/15">{copiedReplyId === (m.id ?? m.createdAt) ? "Copied" : "Copy"}</button><span className="text-[10px] text-emerald-300/90">Online</span></div>
                          </div>
                          <p className="whitespace-pre-wrap break-words">
                            {cleanAiText(m.body)}
                          </p>
                        </div>
                      </div>
                    )}
                  <div className="mt-1 flex items-center gap-1.5 px-1 text-[10px] text-white/45">
                    <span suppressHydrationWarning>{formatTime(m.createdAt)}</span>
                    {isSelf && m.status && (
                      <span className="text-[#E8C97A]/90">
                        · {m.status === "sending" ? "Sending" : "Sent"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={feedEndRef} />
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-2xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Docked Composer */}
        <form
          onSubmit={handleSend}
          className="border-t border-[#C89B3C]/20 bg-[#100a16]/90 px-2.5 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-4 sm:py-4"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/60">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShoutMode((prev) => !prev)}
                className={[
                  "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide transition sm:text-[11px]",
                  shoutMode
                    ? "border-[#E8C97A] bg-[#C89B3C]/20 text-[#E8C97A]"
                    : "border-white/15 bg-white/[0.03] text-white/60",
                ].join(" ")}
              >
                {shoutMode ? "SHOUT + RAINBOW: ON" : "SHOUT: OFF"}
              </button>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                onChange={handleVideoChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                disabled={sending || mediaUploading || isRecording}
                className="shrink-0 rounded-full border border-[#C89B3C]/40 bg-[#181124] px-2.5 py-1 text-[10px] font-semibold text-[#E8C97A] transition hover:border-[#E8C97A] disabled:opacity-45 sm:text-[11px]"
              >
                {mediaUploading ? "Uploading..." : "Video"}
              </button>
              <button
                type="button"
                onClick={toggleVoiceNote}
                disabled={sending || mediaUploading}
                className={[
                  "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition disabled:opacity-45 sm:text-[11px]",
                  isRecording
                    ? "animate-pulse border-rose-400/70 bg-rose-500/20 text-rose-200"
                    : "border-[#C89B3C]/40 bg-[#181124] text-[#E8C97A] hover:border-[#E8C97A]",
                ].join(" ")}
              >
                {isRecording ? "Stop Voice" : "Voice"}
              </button>
            </div>
            <span>{developerLabel}</span>
          </div>

          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend(e);
                }
              }}
              placeholder={shoutMode ? "  Shout something..." : "  Write a message..."}
              className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-white/15 bg-[#181124] px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#E8C97A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="h-[44px] shrink-0 rounded-2xl bg-gradient-to-b from-[#E8C97A] via-[#C89B3C] to-[#8A621E] px-4 text-sm font-bold text-[#120E18] shadow-[0_8px_24px_rgba(200,155,60,0.28)] transition hover:brightness-105 disabled:opacity-45 sm:px-5"
            >
              {sending ? "..." : "Send"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
