import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";

// Figures are added up here, not by the AI.
export async function GET(req: Request) {
  const { response } = await requireUser();
  if (response) return response;
  const db = await createClient();
  const stores = await db.from("nexus_pos_stores").select("id,name").limit(1);
  if (stores.error) return NextResponse.json({ error: "Could not load your store." }, { status: 500 });
  const store = stores.data?.[0];
  if (!store) return NextResponse.json({ store: null });

  const asked = Number(new URL(req.url).searchParams.get("days"));
  const period = [7, 30, 90].includes(asked) ? asked : 30;
  const since = new Date(Date.now() - period * 86400000).toISOString();
  const earlier = new Date(Date.now() - 2 * period * 86400000).toISOString();
  const [orders, products, before] = await Promise.all([
    db.from("nexus_pos_orders")
      .select("total_cents,payment_method,created_at,nexus_pos_order_items(name,quantity,unit_price_cents)")
      .eq("store_id", store.id).eq("status", "paid").gte("created_at", since)
      .order("created_at", { ascending: false }).limit(1000),
    db.from("nexus_pos_products").select("name,stock").eq("store_id", store.id).eq("active", true)
      .lte("stock", 5).order("stock").limit(20),
    db.from("nexus_pos_orders").select("total_cents").eq("store_id", store.id).eq("status", "paid")
      .gte("created_at", earlier).lt("created_at", since).limit(1000),
  ]);
  if (orders.error || products.error || before.error) return NextResponse.json({ error: "Could not load your sales." }, { status: 500 });

  const days: Record<string, number> = {};
  const methods: Record<string, number> = {};
  const items: Record<string, { quantity: number; cents: number }> = {};
  let total = 0;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" });
  for (const order of orders.data) {
    const cents = Number(order.total_cents);
    total += cents;
    const key = day.format(new Date(order.created_at));
    days[key] = (days[key] ?? 0) + cents;
    methods[order.payment_method] = (methods[order.payment_method] ?? 0) + cents;
    for (const item of order.nexus_pos_order_items ?? []) {
      const row = (items[item.name] ??= { quantity: 0, cents: 0 });
      row.quantity += item.quantity;
      row.cents += item.quantity * Number(item.unit_price_cents);
    }
  }
  return NextResponse.json({
    store: store.name,
    period,
    total,
    // Left out when the earlier period was too large to add up in full.
    previous: before.data.length === 1000 ? null : before.data.reduce((sum, o) => sum + Number(o.total_cents), 0),
    orders: orders.data.length,
    capped: orders.data.length === 1000,
    days: Object.entries(days).sort().reverse(),
    methods: Object.entries(methods),
    top: Object.entries(items).sort((a, b) => b[1].quantity - a[1].quantity).slice(0, 5),
    low: products.data,
  });
}
