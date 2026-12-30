import { createClient } from "@/lib/supabase/server";

// Fields that identify people are never sent to the AI provider.
const PRIVATE = /phone|email|customer|user|owner|key|token/i;

function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([name]) => !PRIVATE.test(name))
      .map(([name, v]) => [name, scrub(v)])
  );
}

// Reads with the signed-in user's own session, so database rules limit what is visible.
export async function businessSnapshot() {
  try {
    const db = await createClient();
    const stores = await db.from("nexus_pos_stores").select("*").limit(1);
    const store = stores.data?.[0];
    if (stores.error) return "Business records could not be loaded for this question.";
    if (!store) return "The user has not created a store yet, so there are no business records.";

    const [products, orders] = await Promise.all([
      db.from("nexus_pos_products").select("*").eq("store_id", store.id).eq("active", true).limit(200),
      db.from("nexus_pos_orders").select("*,nexus_pos_order_items(*)").eq("store_id", store.id)
        .order("created_at", { ascending: false }).limit(50),
    ]);

    return JSON.stringify(scrub({
      note: "Fields ending in _cents are KES cents: divide by 100. At most 200 products and the latest 50 orders are included.",
      store: { name: store.name },
      products: products.error ? "could not be loaded" : products.data,
      recentOrders: orders.error ? "could not be loaded" : orders.data,
    })).slice(0, 60000);
  } catch {
    return "Business records could not be loaded for this question.";
  }
}
