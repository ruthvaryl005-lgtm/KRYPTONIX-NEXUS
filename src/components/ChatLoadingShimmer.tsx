export function ChatLoadingShimmer({ label = "Thinking..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="nexus-chat-bubble-loading px-4 py-3 text-sm text-slate-200"
    >
      <span className="nexus-glitter-spark" aria-hidden="true" />
      <span className="nexus-glitter-spark" aria-hidden="true" />
      <span className="nexus-glitter-spark" aria-hidden="true" />
      <span className="relative z-10 tracking-wide">{label}</span>
    </div>
  );
}
