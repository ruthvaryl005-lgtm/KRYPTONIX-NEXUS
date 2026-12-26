"use client";

import { useState, type FormEvent } from "react";

const input = "w-full rounded-xl border border-zinc-800 bg-[#120e19] px-3 py-2 text-sm outline-none focus:border-amber-400";

export function PosSetup({ storeId, onSaved }: { storeId: string | null; onSaved: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const value = (name: string) => String(new FormData(form).get(name) ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(storeId ? "/api/pos/products" : "/api/pos/stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          storeId
            ? {
                storeId,
                sku: value("sku"),
                name: value("name"),
                priceCents: Math.round(Number(value("price")) * 100),
                stock: Number(value("stock")),
              }
            : { name: value("name") }
        ),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error || "Could not save.");
      form.reset();
      onSaved();
    } catch {
      setError("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 rounded-2xl border border-amber-500/30 p-4">
      <p className="text-sm font-semibold">{storeId ? "Add a product" : "Create your store"}</p>
      <input name="name" required placeholder={storeId ? "Product name" : "Store name"} className={input} />
      {storeId && (
        <>
          <input name="sku" required placeholder="SKU" className={input} />
          <input name="price" required type="number" min="0" step="0.01" placeholder="Price (KES)" className={input} />
          <input name="stock" required type="number" min="0" step="1" placeholder="Stock" className={input} />
        </>
      )}
      {error && <p className="text-xs text-rose-300">{error}</p>}
      <button disabled={busy} className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-black disabled:opacity-50">
        {busy ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
