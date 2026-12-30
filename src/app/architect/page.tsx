"use client";

import { useState } from "react";

const fields = [
  ["idea", "What do you want to build?"],
  ["users", "Who will use it?"],
  ["features", "What must it do?"],
  ["platform", "Website, Android app or both?"],
  ["budget", "Budget and deadline"],
] as const;

export default function ArchitectPage() {
  const [form, setForm] = useState<Record<string, string>>({});
  const [plan, setPlan] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setCopied(false);
    const prompt = fields.map(([key, label]) => `${label} ${form[key]?.trim() || "Not stated"}`).join("\n");
    try {
      const res = await fetch("/api/ai/tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: "architect", prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not write the plan.");
      setPlan(data.reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not write the plan.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([plan], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "nexus-plan.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Architect</h1>
      <form onSubmit={submit} className="mt-4 space-y-3">
        {fields.map(([key, label]) => (
          <label key={key} className="block text-sm text-slate-300">
            {label}
            <textarea
              rows={key === "idea" || key === "features" ? 3 : 1}
              maxLength={1500}
              required={key === "idea"}
              value={form[key] ?? ""}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-white"
            />
          </label>
        ))}
        <button disabled={busy} className="rounded-xl bg-amber-400 px-5 py-2 font-bold text-black disabled:opacity-50">
          {busy ? "Planning..." : "Write my plan"}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      {plan && (
        <div className="mt-5 rounded-2xl border border-amber-500/30 bg-[#140d1d] p-4">
          <div className="mb-3 flex gap-2 text-xs">
            <button type="button" onClick={() => navigator.clipboard.writeText(plan).then(() => setCopied(true), () => setError("Could not copy."))} className="rounded-lg border border-amber-400/50 px-3 py-1">
              {copied ? "Copied" : "Copy"}
            </button>
            <button type="button" onClick={download} className="rounded-lg border border-amber-400/50 px-3 py-1">Download</button>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">{plan}</p>
        </div>
      )}
    </div>
  );
}
