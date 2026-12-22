"use client";

import { useState } from "react";

type ChatRole = "user" | "assistant" | "system";

interface ChatMessageBubbleProps {
  role: ChatRole;
  content: string;
  model?: string;
  timestamp?: string;
  fresh?: boolean;
}

export function ChatMessageBubble({
  role,
  content,
  model,
  timestamp,
  fresh = false,
}: ChatMessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = role === "user";
  const classes = [
    "nexus-msg px-4 py-3 text-sm leading-relaxed text-slate-100 max-w-[85%]",
    isUser ? "nexus-msg--user self-end" : "nexus-msg--assistant self-start",
    !isUser && fresh ? "nexus-msg--sparkle" : "",
  ]
    .filter(Boolean)
    .join(" ");

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        const ta = document.createElement("textarea");
        ta.value = content;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className={classes} data-role={role}>
      <header className="mb-1 flex items-center justify-between gap-3 text-[11px] tracking-wide text-slate-400">
        <span className="font-medium uppercase text-sky-300/90">
          {isUser ? "You" : model || "Nexus Copilot"}
        </span>
        <div className="flex items-center gap-2">
          {!isUser && (
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-md border border-white/15 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-amber-200/90 transition hover:border-[#E8C97A]/50 hover:text-[#E8C97A]"
              aria-label="Copy reply"
            >
              {copied ? "Copied" : "Copy"}
            </button>
          )}
          {timestamp ? <time className="tabular-nums">{timestamp}</time> : null}
        </div>
      </header>
      <div className="whitespace-pre-wrap break-words">{content}</div>
    </article>
  );
}
