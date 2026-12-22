export function KBadge() {
  return (
    <div className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-amber-300/60 bg-gradient-to-br from-zinc-900 via-zinc-800 to-amber-950 shadow-sm">
      <span className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_3s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-amber-200/45 to-transparent" />
      <svg viewBox="0 0 24 24" className="relative h-5 w-5" aria-hidden="true">
        <defs>
          <linearGradient id="kShimmer" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="45%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#fde68a" />
          </linearGradient>
        </defs>
        <path
          fill="url(#kShimmer)"
          d="M6 4h3v6.5L15.8 4h3.7l-6.4 7.2L19.8 20h-3.8l-5-6.6L9 15.2V20H6V4z"
        />
      </svg>
    </div>
  );
}
