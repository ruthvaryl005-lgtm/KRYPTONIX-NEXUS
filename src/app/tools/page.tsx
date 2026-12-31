import Link from "next/link";

const tools = [
  ["/architect", "NEXUS Architect", "Turn an idea into a software plan."],
  ["/insight", "NEXUS Insight", "See your sales figures and analyse data."],
  ["/flow", "NEXUS Flow", "Low stock warnings, daily sales and reminders."],
  ["/vision", "NEXUS Vision", "Ask about a photo or a PDF."],
  ["/vault", "NEXUS Vault", "Keep your own files private."],
  ["/images", "NEXUS Pictures", "Make a picture from a description."],
  ["/calls", "NEXUS Calls", "Save numbers and call them from your phone."],
];

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Tools</h1>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {tools.map(([href, name, text]) => (
          <Link key={href} href={href} className="rounded-2xl border border-amber-500/30 bg-[#140d1d] p-4">
            <p className={`font-semibold ${href === "/calls" ? "kx-call-text" : "text-amber-200"}`}>{name}</p>
            <p className="mt-1 text-sm text-slate-300">{text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
