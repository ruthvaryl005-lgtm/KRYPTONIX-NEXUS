"use client";

import { loadPos } from "@/lib/pos-client";
import { ProductManager } from "@/components/product-manager";
import { PosSetup } from "@/components/pos-setup";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PosCartSheet,
  type CartLine,
  type CartProduct,
  type SettledOrder,
} from "@/components/pos-cart-sheet";

type ApiProduct = CartProduct & {
  active?: boolean;
  category?: string;
};

type ApiOrder = SettledOrder;

function formatKes(cents: number) {
  return `KES ${Math.round(cents / 100).toLocaleString("en-KE")}`;
}

export default function PosPage() {
  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [storeId, setStoreId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshData = useCallback(async () => {
    try {
      const data = await loadPos();
      setStoreId(data.storeId);
      setProducts(data.products);
      setOrders(data.orders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load the POS");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  }, [products, query]);

  function addToCart(product: ApiProduct) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((line) => line.product.id === product.id);
      if (!existing) {
        return [...prev, { product, quantity: 1 }];
      }
      if (existing.quantity >= product.stock) return prev;
      return prev.map((line) =>
        line.product.id === product.id
          ? { ...line, quantity: line.quantity + 1 }
          : line
      );
    });
  }

  return (
    <main className="min-h-screen bg-[#09070d] px-4 pt-5 pb-28 text-zinc-100">
      <div className="mx-auto max-w-2xl space-y-4">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-amber-400">
              KRYPTONIX-NEXUS POS
            </p>
            <h1 className="text-2xl font-bold">Register Terminal</h1>
          </div>
          <button
            type="button"
            onClick={refreshData}
            className="rounded-xl border border-zinc-700 px-3 py-2 text-xs text-zinc-300"
          >
            Refresh
          </button>
            <SignOutButton />
        </header>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or SKU..."
          className="w-full rounded-2xl border border-zinc-800 bg-[#120e19] px-4 py-3 text-sm outline-none focus:border-amber-400"
        />

        {loading ? (
          <p className="text-sm text-zinc-400">Loading catalog...</p>
        ) : (
          <div className="space-y-3">
            {filtered.map((product) => (
              <button
                key={product.id}
                type="button"
                disabled={product.stock <= 0}
                onClick={() => addToCart(product)}
                className="flex w-full items-center justify-between rounded-2xl border border-amber-500/30 bg-[#140f1d] p-4 text-left disabled:opacity-40"
              >
                <div>
                  <p className="text-xs uppercase tracking-wider text-zinc-400">
                    {product.sku}
                  </p>
                  <p className="text-base font-semibold">{product.name}</p>
                  <p className="text-xs text-zinc-400">{product.stock} left</p>
                </div>
                <p className="text-base font-bold text-amber-300">
                  {formatKes(product.priceCents)}
                </p>
              </button>
            ))}
          </div>
        )}

        {error && <p className="text-sm text-rose-300">{error}</p>}
        {!loading && !error && <PosSetup storeId={storeId} onSaved={refreshData} />}

        <ProductManager
          products={products}
          onChanged={() => {
            setCart([]); // prices or stock may have changed
            refreshData();
          }}
        />

        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
            Recent Orders ({orders.length})
          </h2>
          {orders.map((order) => (
            <div
              key={order.id}
              className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#120e19] px-4 py-3 text-sm"
            >
              <div>
                <p className="font-mono text-xs text-amber-300">{order.id}</p>
                <p className="text-xs text-zinc-400">
                  {order.items.length} item(s)
                </p>
              </div>
              <p className="font-semibold">{formatKes(order.totalCents)}</p>
            </div>
          ))}
        </section>
      </div>

      <PosCartSheet
        storeId={storeId}
        cart={cart}
        onUpdateQty={(productId, nextQty) => {
          setCart((prev) =>
            nextQty <= 0
              ? prev.filter((line) => line.product.id !== productId)
              : prev.map((line) =>
                  line.product.id === productId
                    ? { ...line, quantity: nextQty }
                    : line
                )
          );
        }}
        onClearCart={() => setCart([])}
        onOrderSettled={() => {
          refreshData();
        }}
      />
    </main>
  );
}
