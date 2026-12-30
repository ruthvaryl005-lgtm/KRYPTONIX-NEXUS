"use client";

import { useState, type FormEvent } from "react";

type Product = { id: string; sku: string; name: string; priceCents: number; stock: number };

const input = "w-full rounded-xl border border-zinc-800 bg-[#0b090f] px-3 py-2 text-sm outline-none focus:border-amber-400";
const button = "rounded-lg border border-zinc-700 px-3 py-1 text-xs";

export function ProductManager({ products, onChanged }: { products: Product[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(method: "PATCH" | "DELETE", body: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/pos/products", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Something went wrong.");
      setEditing(null);
      onChanged();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  function save(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    send("PATCH", {
      id,
      name: String(form.get("name")),
      sku: String(form.get("sku")),
      priceCents: Math.round(Number(form.get("price")) * 100),
      stock: Number(form.get("stock")),
    });
  }

  if (!products.length) return null;

  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">Manage products</h2>
      {error && <p className="text-sm text-rose-300">{error}</p>}
      {products.map((p) =>
        editing === p.id ? (
          <form key={p.id} onSubmit={(e) => save(e, p.id)} className="space-y-2 rounded-xl border border-amber-500/30 p-3">
            <label className="block text-xs text-zinc-400">Name<input name="name" required defaultValue={p.name} className={input} /></label>
            <label className="block text-xs text-zinc-400">SKU<input name="sku" required defaultValue={p.sku} className={input} /></label>
            <label className="block text-xs text-zinc-400">Price (KES)<input name="price" type="number" min="0" step="0.01" required defaultValue={p.priceCents / 100} className={input} /></label>
            <label className="block text-xs text-zinc-400">Stock<input name="stock" type="number" min="0" step="1" required defaultValue={p.stock} className={input} /></label>
            <div className="flex gap-2">
              <button disabled={busy} className="rounded-lg bg-amber-400 px-4 py-1.5 text-xs font-semibold text-black">{busy ? "Saving..." : "Save"}</button>
              <button type="button" onClick={() => setEditing(null)} className={button}>Cancel</button>
            </div>
          </form>
        ) : (
          <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#120e19] px-4 py-2 text-sm">
            <span className="min-w-0 truncate">{p.name}</span>
            <span className="flex shrink-0 gap-2">
              <button type="button" onClick={() => setEditing(p.id)} className={button}>Edit</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => window.confirm(`Delete ${p.name}?`) && send("DELETE", { id: p.id })}
                className={`${button} text-rose-300`}
              >
                Delete
              </button>
            </span>
          </div>
        )
      )}
    </section>
  );
}
