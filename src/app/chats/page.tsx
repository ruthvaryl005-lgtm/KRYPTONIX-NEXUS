import { NexusChatsPanel } from "@/components/NexusChatsPanel";
import { SignOutButton } from "@/components/auth/SignOutButton";

export default function ChatsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-3 py-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">Kryptonix Nexus</span>
          <SignOutButton />
        </div>
      <NexusChatsPanel />
    </main>
  );
}
