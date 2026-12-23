export function SignOutButton({ className = '' }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post">
      <button
        type="submit"
        className={`min-h-[36px] rounded-lg border border-neutral-700 bg-neutral-900 px-3 text-xs font-medium text-neutral-200 transition hover:bg-neutral-800 hover:text-white ${className}`}
      >
        Sign out
      </button>
    </form>
  );
}
