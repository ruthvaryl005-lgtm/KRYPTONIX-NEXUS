"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { saveToVault, VAULT } from "@/lib/vault";

type VaultFile = { path: string; name: string; size: number };

export default function VaultPage() {
  const [files, setFiles] = useState<VaultFile[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    const db = createClient();
    const { data } = await db.auth.getUser();
    if (!data.user) return setError("Please sign in again.");
    const list = await db.storage.from(VAULT).list(data.user.id, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
    if (list.error) return setError("Could not load your files.");
    setFiles(list.data.map((f) => ({
      path: `${data.user!.id}/${f.name}`,
      name: f.name.replace(/^\d+__/, ""),
      size: Number(f.metadata?.size ?? 0),
    })));
  }, []);

  useEffect(() => {
    load().finally(() => setBusy(false));
  }, [load]);

  async function upload(file: File) {
    if (file.size > 50 * 1024 * 1024) return setError("Files can be up to 50 MB.");
    setBusy(true);
    setError("");
    try {
      await saveToVault(file, file.name);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  async function download(f: VaultFile) {
    const { data, error } = await createClient().storage.from(VAULT).createSignedUrl(f.path, 60, { download: f.name });
    if (error) return setError("Could not open that file.");
    window.location.href = data.signedUrl;
  }

  async function remove(f: VaultFile) {
    if (!window.confirm(`Delete "${f.name}" permanently?`)) return;
    const { error } = await createClient().storage.from(VAULT).remove([f.path]);
    if (error) return setError("Could not delete that file.");
    await load();
  }

  const used = files.reduce((sum, f) => sum + f.size, 0) / 1048576;

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Vault</h1>
      <p className="text-sm text-slate-300">Private to your account. {used.toFixed(1)} MB of about 200 MB used.</p>
      <label className="mt-4 block rounded-2xl border border-dashed border-amber-500/40 p-4 text-sm text-slate-200">
        {busy ? "Working..." : "Add a file (up to 50 MB)"}
        <input type="file" disabled={busy} className="mt-2 block" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }} />
      </label>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      <ul className="mt-4 space-y-2">
        {files.map((f) => (
          <li key={f.path} className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#140d1d] p-3 text-sm">
            <span className="min-w-0 flex-1 break-words text-slate-100">{f.name}</span>
            <span className="text-xs text-slate-400">{(f.size / 1048576).toFixed(1)} MB</span>
            <button type="button" onClick={() => download(f)} className="rounded-lg border border-amber-400/50 px-2 py-1 text-xs">Download</button>
            <button type="button" onClick={() => remove(f)} className="rounded-lg border border-red-400/50 px-2 py-1 text-xs text-red-200">Delete</button>
          </li>
        ))}
      </ul>
      {!busy && files.length === 0 && <p className="mt-4 text-sm text-slate-400">No files yet.</p>}
    </div>
  );
}
