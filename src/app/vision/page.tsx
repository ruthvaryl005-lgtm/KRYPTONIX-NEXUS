"use client";

import { useState } from "react";

const QUESTIONS = ["Describe this", "Read out all the text", "Summarise this document", "List the items and prices"];

export default function VisionPage() {
  const [file, setFile] = useState<File | null>(null);
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setError("Choose a photo or PDF first.");
    setBusy(true);
    setError("");
    setReply("");
    const form = new FormData();
    form.set("file", file);
    form.set("question", question);
    try {
      const res = await fetch("/api/ai/vision", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not read that file.");
      setReply(data.reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Vision</h1>
      <p className="text-sm text-slate-300">The file is sent to Google Gemini. Leave out IDs, bank details and other private papers.</p>
      <form onSubmit={ask} className="mt-4 space-y-3">
        <label className="block rounded-2xl border border-dashed border-amber-500/40 p-4 text-sm text-slate-200">
          Photo or PDF, up to 16 MB
          <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" className="mt-2 block" onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setReply("");
            setError("");
          }} />
        </label>
        <div className="flex flex-wrap gap-2 text-xs">
          {QUESTIONS.map((q) => (
            <button key={q} type="button" onClick={() => setQuestion(q)} className="rounded-full border border-white/20 px-3 py-1">{q}</button>
          ))}
        </div>
        <textarea required maxLength={4000} rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you want to know?" className="w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-white" />
        <button disabled={busy || !file} className="rounded-xl bg-amber-400 px-5 py-2 font-bold text-black disabled:opacity-50">
          {busy ? "Looking..." : "Ask"}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      {reply && <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-amber-500/30 bg-[#140d1d] p-4 text-sm leading-relaxed text-slate-100">{reply}</p>}
    </div>
  );
}
