"use client";

import { SignOutButton } from "@/components/auth/SignOutButton";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type AiMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  shout?: boolean;
};

type Conversation = { id: string; title: string; created_at: string; updated_at: string };

type ParsedSection = {
  heading: string | null;
  lines: string[];
};

function cleanAiText(raw: string): string {
  return raw
    .split("\n")
    .map((line) => line.replace(/^[#>*\s-]+/g, "").replace(/[*#`~]+/g, "").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function parseAssistantSections(raw: string): {
  intro: string[];
  sections: ParsedSection[];
} {
  const cleaned = cleanAiText(raw);
  const lines = cleaned.split("\n").map((l) => l.trim()).filter(Boolean);

  const knownHeadings = new Set([
    "inventory insights",
    "pricing & vat",
    "pricing and vat",
    "trends",
    "action plan",
    "summary",
    "recommendations",
  ]);

  const intro: string[] = [];
  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;

  for (const line of lines) {
    const normalized = line.replace(/:$/, "").toLowerCase();
    const isHeading =
      knownHeadings.has(normalized) ||
      (line.endsWith(":") && line.length <= 36 && !/^\d+\./.test(line));

    if (isHeading) {
      current = { heading: line.replace(/:$/, ""), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      intro.push(line);
    }
  }

  return { intro, sections };
}

const CORE_MODES = [{id:"general",label:"General"},{id:"strategy",label:"Strategy"},{id:"research",label:"Research"},{id:"technical",label:"Technical"},{id:"architect",label:"Architect"}] as const;
const STARTERS = [
  "Which products are low on stock?",
  "Summarise my recent sales",
  "Build a startup strategy",
  "Create a marketing plan",
];

const ARCHITECT_STARTERS = [
  "Plan a new app with me",
  "Plan the next feature for KRYPTONIX NEXUS",
  "Design a database for bookings",
];

export default function AiAssistancePage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [mode, setMode] = useState<(typeof CORE_MODES)[number]["id"]>("general");
  const [input, setInput] = useState("");
  const [shoutMode, setShoutMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState<AiMessage | null>(null);
  const [editText, setEditText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const voiceTurn = useRef(false);

  // Read the reply aloud only when the question was spoken.
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (!voiceTurn.current || last?.role !== "assistant" || !window.speechSynthesis) return;
    voiceTurn.current = false;
    const speech = new SpeechSynthesisUtterance(cleanAiText(last.text));
    speech.onend = speech.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(speech);
  }, [messages]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function talk() {
    const w = window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any };
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) return setError("Talking is not supported in this browser. Try Chrome.");
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    const recognition = new Recognition();
    let heard = false;
    recognition.lang = "en-KE";
    recognition.onresult = (e: any) => {
      heard = true;
      voiceTurn.current = true;
      sendPrompt(String(e.results[0][0].transcript));
    };
    const reasons: Record<string, string> = {
      "not-allowed": "The microphone is blocked. Allow it for this site in your browser settings.",
      "service-not-allowed": "This browser blocks speech recognition. Open the site in Chrome.",
      "no-speech": "I did not hear anything. Tap Talk to Core and speak straight away.",
      "audio-capture": "No microphone was found, or another app is using it.",
      network: "Speech recognition needs an internet connection. Check yours and try again.",
      "language-not-supported": "Speech recognition does not support this language here.",
    };
    recognition.onerror = (e: any) => {
      heard = true;
      setError(reasons[e.error] ?? `Voice did not work (${e.error}).`);
    };
    recognition.onend = () => {
      setListening(false);
      if (!heard) setError(reasons["no-speech"]);
    };
    setError(null);
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
      setError("Voice could not start. Reload the page and try again.");
    }
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  }

  async function store(m: AiMessage, threadId: string | null = conversationId) {
    if(!threadId) throw new Error("Conversation is still loading.");
    const res = await fetch("/api/ai/copilot", {method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:m.id,conversationId:threadId,role:m.role,content:m.text,saved:false})});
    if(!res.ok) throw new Error("Could not sync chat history.");
  }
  async function removeMessage(m: AiMessage) {
    if(!window.confirm("Delete this message permanently?"))return;
    setBusyId(m.id); setError(null);
    try {const res=await fetch("/api/ai/copilot",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:m.id})}); if(!res.ok)throw new Error("Could not delete message."); setMessages(prev=>prev.filter(x=>x.id!==m.id)); if(editing?.id===m.id)setEditing(null);}
    catch(e){setError(e instanceof Error?e.message:"Delete failed.");}finally{setBusyId(null);}
  }
  async function changeMessage(m:AiMessage, text:string) {
    const next={...m,text}; setBusyId(m.id); setError(null);
    try{await store(next);setMessages(prev=>prev.map(x=>x.id===m.id?next:x));setEditing(null);}
    catch(e){setError(e instanceof Error?e.message:"Could not update message.");}finally{setBusyId(null);}
  }
  useEffect(() => {
    let active=true;
    async function loadHistory(){
      try {
        const res = await fetch("/api/ai/copilot", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const message = typeof data.error === "string" ? data.error : `Could not load conversations (HTTP ${res.status}).`;
          throw new Error(message);
        }
        if (active) {
          setConversations(Array.isArray(data.conversations) ? data.conversations : []);
          setConversationId(typeof data.conversationId === "string" ? data.conversationId : null);
          setMessages(Array.isArray(data.messages)
            ? data.messages.map((m: { id: string; role: "user" | "assistant"; content: string }) => ({
                id: m.id, role: m.role, text: m.content,
              }))
            : []);
          setError(null);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Could not load conversation history.");
      } finally {
        if (active) setReady(true);
      }
    }
    loadHistory();return()=>{active=false;};
  }, []);

  async function switchConversation(id:string) {
    if(id===conversationId)return;
    setReady(false);setError(null);setEditing(null);
    try{const res=await fetch("/api/ai/copilot?conversationId="+encodeURIComponent(id),{cache:"no-store"});const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not open conversation.");setConversationId(data.conversationId);setMessages((data.messages??[]).map((m:{id:string;role:"user"|"assistant";content:string;saved:boolean})=>({id:m.id,role:m.role,text:m.content,saved:m.saved})));setConversations(data.conversations??conversations);}
    catch(e){setError(e instanceof Error?e.message:"Could not switch conversation.");}
    finally{setReady(true);}
  }
  async function createConversation() {
    setError(null);
    try{const res=await fetch("/api/ai/copilot",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"create"})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not create conversation.");const next=data.conversation as Conversation;setConversations(prev=>[next,...prev]);setConversationId(next.id);setMessages([]);setEditing(null);}
    catch(e){setError(e instanceof Error?e.message:"Could not create conversation.");}
  }
  async function deleteConversation() {
    if(!conversationId||!window.confirm("Delete this entire conversation and all its messages?"))return;
    try{const res=await fetch("/api/ai/copilot",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({conversationId})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not delete conversation.");const remaining=conversations.filter(x=>x.id!==conversationId);setConversations(remaining);if(remaining.length){await switchConversation(remaining[0].id);}else{await createConversation();}}
    catch(e){setError(e instanceof Error?e.message:"Could not delete conversation.");}
  }

  async function regenerateReply() {
    if(loading || !ready) return;
    const lastUserIndex = messages.map(m=>m.role).lastIndexOf("user");
    if(lastUserIndex<0)return;
    const question=messages[lastUserIndex];
    const previousReply=messages[lastUserIndex+1]?.role==="assistant"?messages[lastUserIndex+1]:null;
    if(previousReply && messages.length!==lastUserIndex+2){setError("Regeneration is only available for the latest reply.");return;}
    setLoading(true);setError(null);
    try {
      const res=await fetch("/api/ai/copilot",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:question.text,conversationId,mode,history:messages.slice(Math.max(0,lastUserIndex-12),lastUserIndex).map(m=>({role:m.role,text:m.text}))})});
      const data=await res.json().catch(()=>({}));
      if(!res.ok||typeof data.reply!=="string"||!data.reply.trim())throw new Error(data.error||"Could not regenerate response.");
      const next:AiMessage={id:crypto.randomUUID(),role:"assistant",text:data.reply};
      await store(next);
      if(previousReply){
        const del=await fetch("/api/ai/copilot",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:previousReply.id})});
        if(!del.ok){await fetch("/api/ai/copilot",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:next.id})});throw new Error("Could not replace the old reply.");}
      }
      setMessages(prev=>[...prev.filter(m=>m.id!==previousReply?.id),next]);
    }catch(e){setError(e instanceof Error?e.message:"Regeneration failed.");}finally{setLoading(false);}
  }

  async function sendPrompt(promptText: string) {
    const raw = promptText.trim();
    if (!raw || loading || !ready) return;

    const finalPrompt = shoutMode ? raw.toUpperCase() : raw;

    setError(null);
    setLoading(true);
    setInput("");

    const userMessage: AiMessage={id:crypto.randomUUID(),role:"user",text:finalPrompt,shout:shoutMode};
    setMessages(prev=>[...prev,userMessage]);

    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: finalPrompt, conversationId, mode, history: messages.slice(-12).map(m => ({ role: m.role, text: m.text })) }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessages(prev=>prev.filter(m=>m.id!==userMessage.id));
        setError(data.error || `Request failed (${res.status}).`);
        return;
      }
      if(data.conversationId && data.conversationId!==conversationId){setConversationId(data.conversationId);const refresh=await fetch("/api/ai/copilot?conversationId="+encodeURIComponent(data.conversationId),{cache:"no-store"});if(refresh.ok){const history=await refresh.json();setConversations(history.conversations??[]);}}

      const reply =
        typeof data.reply === "string"
          ? data.reply
          : typeof data.message === "string"
            ? data.message
            : "No response generated.";

      const assistantMessage:AiMessage={id:crypto.randomUUID(),role:"assistant",text:reply};
      setMessages(prev=>[...prev,assistantMessage]);
      try{await store(userMessage,data.conversationId??conversationId);await store(assistantMessage,data.conversationId??conversationId);const refresh=await fetch("/api/ai/copilot?conversationId="+encodeURIComponent(data.conversationId??conversationId??""),{cache:"no-store"});if(refresh.ok){const history=await refresh.json();setConversations(history.conversations??[]);}}catch{console.warn("NEXUS Core chat history sync failed.");}
    } catch {
      setError("Network error talking to KRYPTONIX NEXUS AI.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09070c] text-slate-100">

      <main className="mx-auto flex max-w-5xl flex-col px-3 py-4 sm:px-6">
        <div className="flex min-h-[calc(100dvh-7.5rem)] flex-col overflow-hidden rounded-3xl border border-[#C89B3C]/35 bg-[radial-gradient(ellipse_at_top,_#261733_0%,_#120c18_55%,_#09070c_100%)] shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
          <header className="flex items-center justify-between border-b border-[#C89B3C]/20 bg-[#120c19]/85 px-4 py-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E8C97A]">
                Central Intelligence
              </p>
              <h1 className="text-base font-bold text-white">NEXUS Core</h1>
            </div>
            <SignOutButton />
          </header>

          <nav className="flex gap-2 border-b border-[#C89B3C]/15 px-4 py-2 text-xs">
            {[["/", "Overview"], ["/pos", "Open POS"], ["/chats", "Open Chats"]].map(([href, label]) => (
              <Link key={href} href={href} className="rounded-full border border-[#C89B3C]/40 px-3 py-1 text-[#E8C97A]">
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-2 border-b border-[#C89B3C]/15 px-4 py-2">
            <select aria-label="Conversation" value={conversationId??""} onChange={e=>switchConversation(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/20 bg-[#181124] px-3 py-2 text-xs text-white">
              {conversations.map(thread=><option key={thread.id} value={thread.id}>{thread.title}</option>)}
            </select>
            <button type="button" onClick={createConversation} className="rounded-lg border border-[#E8C97A]/50 px-3 py-2 text-xs text-[#E8C97A]">+ New chat</button>
            <button type="button" onClick={deleteConversation} className="rounded-lg border border-red-400/40 px-3 py-2 text-xs text-red-200">Delete chat</button>
          </div>
          <div className="flex flex-wrap gap-2 border-b border-[#C89B3C]/15 px-4 py-2" aria-label="Core intelligence modes">
            {CORE_MODES.map(m=><button key={m.id} type="button" aria-pressed={mode===m.id} onClick={()=>setMode(m.id)} className={`rounded-full border px-3 py-1 text-xs ${mode===m.id?"border-[#E8C97A] bg-[#C89B3C]/20 text-[#E8C97A]":"border-white/20 text-white/70"}`}>{m.label}</button>)}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 ? (
              <div className="mx-auto mt-8 max-w-md rounded-3xl border border-[#C89B3C]/25 bg-[#140d1d]/80 p-6 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E8C97A]">
                  Ready
                </p>
                <p className="mt-2 text-sm text-white/75">
                  Ask about business, technology, research or strategy. Choose an intelligence mode above.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {(mode === "architect" ? ARCHITECT_STARTERS : STARTERS).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => sendPrompt(chip)}
                      className="rounded-full border border-[#C89B3C]/40 bg-[#1c1328] px-3 py-1.5 text-xs font-medium text-[#E8C97A] hover:bg-[#C89B3C]/20"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === "user";
                const isShout = Boolean(isUser && m.shout);
                const isLatestReply = !isUser && m.id === messages[messages.length - 1]?.id;

                const actions = <div className="flex flex-wrap gap-2 text-xs">
                  {isLatestReply && <button type="button" disabled={loading} onClick={regenerateReply} className="rounded-md border border-[#E8C97A]/40 px-2 py-1">Regenerate</button>}
                  <button type="button" disabled={busyId===m.id} onClick={()=>handleCopy(m.id,m.text)} className="rounded-md border border-white/20 px-2 py-1">{copiedId===m.id?"Copied":"Copy"}</button>
                  <button type="button" disabled={busyId===m.id} onClick={()=>{setEditing(m);setEditText(m.text);}} className="rounded-md border border-white/20 px-2 py-1">Edit</button>
                  <button type="button" disabled={busyId===m.id} onClick={()=>removeMessage(m)} className="rounded-md border border-red-400/50 px-2 py-1 text-red-200">Delete</button>
                </div>;
                if(editing?.id===m.id)return <div key={m.id} className="space-y-2 rounded-xl border border-[#E8C97A]/40 p-3"><textarea aria-label="Edit message" value={editText} onChange={e=>setEditText(e.target.value)} maxLength={8000} className="w-full min-h-28 rounded bg-[#181124] p-3 text-white"/><div className="flex gap-2"><button type="button" disabled={!editText.trim()||busyId===m.id} onClick={()=>changeMessage(m,editText)} className="rounded border border-[#E8C97A] px-3 py-1">Update</button><button type="button" onClick={()=>setEditing(null)} className="px-3 py-1">Cancel</button></div></div>;
                if (isUser) {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap text-white nexus-sent-rainbow ${
                          isShout ? "nexus-sent-rainbow--shout" : ""
                        }`}
                      >
                        {m.text}
                        <div className="mt-2">{actions}</div>
                      </div>
                    </div>
                  );
                }

                const { intro, sections } = parseAssistantSections(m.text);

                return (
                  <div key={m.id} className="flex justify-start">
                    <div
                      className={`nexus-ai-decorated-frame w-full max-w-[92%] ${
                        isLatestReply ? "nexus-ai-decorated-frame--latest" : ""
                      }`}
                    >
                      <div className="nexus-ai-decorated-inner p-4 text-[15.5px] leading-relaxed text-[#F8F1DC]" style={{ fontFamily: '"Times New Roman", Times, Georgia, serif', fontWeight: 700, fontSynthesisWeight: "none" }}>
                        <div className="nexus-ai-ui-label mb-2.5 flex items-center justify-between border-b border-[#E8C97A]/25 pb-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E8C97A]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#E8C97A]" />
                            KRYPTONIX AI
                          </span>
                          <span className="text-[10px] text-white/50">Online</span>
                        </div>

                        {intro.length > 0 && (
                          <p className="mb-3 leading-relaxed text-white/90">
                            {intro.join(" ")}
                          </p>
                        )}

                        {sections.length > 0 ? (
                          <div className="space-y-2.5">
                            {sections.map((sec, sIdx) => (
                              <div
                                key={`${m.id}-s-${sIdx}`}
                                className="rounded-xl border border-[#E8C97A]/20 border-l-2 border-l-[#E8C97A] bg-[#1c142b]/85 px-3.5 py-2.5"
                              >
                                {sec.heading && (
                                  <div className="mb-1.5 text-sm font-bold tracking-wide text-[#F3D88C]">
                                    {sec.heading}
                                  </div>
                                )}
                                <ul className="space-y-1.5 text-[15px] leading-relaxed text-slate-100">
                                  {sec.lines.map((line, lIdx) => (
                                    <li key={`${m.id}-l-${lIdx}`} className="flex gap-2">
                                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E8C97A]/80" />
                                      <span>{line.replace(/^\d+\.\s*/, "")}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap leading-relaxed text-slate-100">
                            {cleanAiText(m.text)}
                          </p>
                        )}
                        <div className="mt-3 border-t border-[#E8C97A]/20 pt-3">
                          {actions}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#C89B3C]/25 bg-[#161021] px-3.5 py-1.5 text-xs text-[#E8C97A]">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#E8C97A]" />
                KRYPTONIX is preparing your reply...
              </div>
            )}
          </div>

          {error && (
            <div className="mx-4 mb-2 rounded-2xl border border-red-500/40 bg-red-950/60 px-3.5 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="border-t border-[#C89B3C]/20 bg-[#100a16]/90 p-3 sm:p-4"
          >
            <div className="mb-2 flex items-center justify-between text-[11px] text-white/60">
              <button
                type="button"
                onClick={() => setShoutMode((prev) => !prev)}
                className={[
                  "rounded-full border px-3 py-1 font-semibold transition",
                  shoutMode
                    ? "border-[#E8C97A] bg-[#C89B3C]/20 text-[#E8C97A]"
                    : "border-white/15 bg-white/[0.03] text-white/60",
                ].join(" ")}
              >
                {shoutMode ? "SHOUT + RAINBOW: ON" : "SHOUT: OFF"}
              </button>
              <span>Built by Ruth</span>
            </div>

            <div className="mb-2 flex gap-2 text-xs">
              <button type="button" onClick={talk} disabled={!ready || loading || listening} className="rounded-full border border-[#E8C97A]/50 px-4 py-2 font-semibold text-[#E8C97A] disabled:opacity-45">
                {listening ? "Listening..." : "Talk to Core"}
              </button>
              {speaking && (
                <button type="button" onClick={() => { window.speechSynthesis.cancel(); setSpeaking(false); }} className="rounded-full border border-white/30 px-4 py-2 text-white">
                  Stop speaking
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  shoutMode
                    ? "Shout a Copilot prompt..."
                    : "Ask NEXUS Core anything..."
                }
                className="min-h-[44px] flex-1 rounded-2xl border border-white/15 bg-[#181124] px-4 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#E8C97A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!ready || loading || !input.trim()}
                className="kryptonix-shimmer relative h-[44px] overflow-hidden rounded-2xl bg-gradient-to-b from-[#E8C97A] via-[#C89B3C] to-[#8A621E] px-5 text-sm font-bold text-[#120E18] disabled:opacity-45"
              >
                Ask
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
