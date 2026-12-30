"use client";

import { useState } from "react";
import { saveToVault } from "@/lib/vault";

export default function ImagesPage() {
  const [prompt, setPrompt] = useState("");
  const [image, setImage] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not make that picture.");
      setImage(data.image);
      setNote(`${data.left} pictures left today.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not make that picture.");
    } finally {
      setBusy(false);
    }
  }

  async function keep() {
    try {
      await saveToVault(await (await fetch(image)).blob(), "nexus-picture.jpg");
      setNote("Saved to your Vault.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Pictures</h1>
      <p className="text-sm text-slate-300">10 pictures a day. Your description is sent to Cloudflare.</p>
      <form onSubmit={create} className="mt-4 space-y-3">
        <textarea required maxLength={2000} rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the picture" className="w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-white" />
        <button disabled={busy} className="rounded-xl bg-amber-400 px-5 py-2 font-bold text-black disabled:opacity-50">
          {busy ? "Making..." : "Make picture"}
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      {image && (
        <div className="mt-4">
          <img src={image} alt={prompt} className="w-full rounded-2xl" />
          <div className="mt-2 flex gap-2 text-sm">
            <a href={image} download="nexus-picture.jpg" className="rounded-lg border border-amber-400/50 px-3 py-1">Download</a>
            <button type="button" onClick={keep} className="rounded-lg border border-amber-400/50 px-3 py-1">Save to Vault</button>
          </div>
        </div>
      )}
      {note && <p className="mt-2 text-xs text-slate-400">{note}</p>}
    </div>
  );
}
