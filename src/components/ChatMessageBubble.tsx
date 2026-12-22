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
  const isUser = role === "user";
  const classes = [
    "nexus-msg px-4 py-3 text-sm leading-relaxed text-slate-100 max-w-[85%]",
    isUser ? "nexus-msg--user self-end" : "nexus-msg--assistant self-start",
    !isUser && fresh ? "nexus-msg--sparkle" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={classes} data-role={role}>
      <header className="mb-1 flex items-center justify-between gap-3 text-[11px] tracking-wide text-slate-400">
        <span className="font-medium uppercase text-sky-300/90">
          {isUser ? "You" : model || "Nexus Copilot"}
        </span>
        {timestamp ? <time className="tabular-nums">{timestamp}</time> : null}
      </header>
      <div className="whitespace-pre-wrap break-words">{content}</div>
    </article>
  );
}
