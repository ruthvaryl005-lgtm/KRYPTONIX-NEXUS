// Browser helpers: the POS API works per store and returns database column names.
export async function loadPos() {
  const storeRes = await fetch("/api/pos/stores", { cache: "no-store" });
  const storeData = await storeRes.json();
  if (!storeRes.ok) throw new Error(storeData.error || "Failed to load stores");
  const storeId: string | null = storeData.stores?.[0]?.id?.toString() ?? null;
  if (!storeId) return { storeId, products: [], orders: [] };

  const query = `?storeId=${encodeURIComponent(storeId)}`;
  const [prodRes, ordRes] = await Promise.all([
    fetch(`/api/pos/products${query}`, { cache: "no-store" }),
    fetch(`/api/pos/orders${query}`, { cache: "no-store" }),
  ]);
  const prod = await prodRes.json();
  const ord = await ordRes.json();
  if (!prodRes.ok) throw new Error(prod.error);
  if (!ordRes.ok) throw new Error(ord.error);

  /* eslint-disable @typescript-eslint/no-explicit-any */
  return {
    storeId,
    products: (prod.products ?? []).map((p: any) => ({
      id: String(p.id),
      sku: p.sku,
      name: p.name,
      priceCents: p.price_cents,
      stock: p.stock,
    })),
    orders: (ord.orders ?? []).map((o: any) => ({
      id: String(o.id),
      createdAt: o.created_at,
      status: String(o.status ?? "PAID").toUpperCase(),
      totalCents: o.total_cents ?? 0,
      total: (o.total_cents ?? 0) / 100,
      items: o.nexus_pos_order_items ?? [],
    })),
  };
}
