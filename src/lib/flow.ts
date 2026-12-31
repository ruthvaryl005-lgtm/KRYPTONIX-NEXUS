import { createClient } from "@/lib/supabase/client";

export type Reminder = { id: number; title: string; due_at: string; repeat: "none" | "daily" | "weekly"; done: boolean };

// Kenya is three hours ahead of UTC all year.
export const nairobiNow = () => new Date(Date.now() + 3 * 3600000).toISOString();

export async function loadFlow() {
  const db = createClient();
  const [settings, reminders, store] = await Promise.all([
    db.from("nexus_flow_settings").select("low_stock,daily_summary").maybeSingle(),
    db.from("nexus_reminders").select("id,title,due_at,repeat,done").eq("done", false).order("due_at"),
    db.from("nexus_pos_stores").select("id").limit(1),
  ]);
  if (settings.error || reminders.error || store.error) throw new Error("Could not load Flow.");
  const lowStock: number = settings.data?.low_stock ?? 5;
  const dailySummary: boolean = settings.data?.daily_summary ?? true;
  const storeId: string | undefined = store.data[0]?.id;
  let low: { name: string; stock: number }[] = [];
  let today: { count: number; total: number } | null = null;
  if (storeId) {
    const [products, orders] = await Promise.all([
      db.from("nexus_pos_products").select("name,stock").eq("store_id", storeId).eq("active", true)
        .lte("stock", lowStock).order("stock").limit(50),
      db.from("nexus_pos_orders").select("total_cents").eq("store_id", storeId).neq("status", "failed")
        .gte("created_at", `${nairobiNow().slice(0, 10)}T00:00:00+03:00`).limit(1000),
    ]);
    if (products.error || orders.error) throw new Error("Could not load your store.");
    low = products.data;
    today = { count: orders.data.length, total: orders.data.reduce((sum, o) => sum + Number(o.total_cents), 0) };
  }
  return { lowStock, dailySummary, reminders: reminders.data as Reminder[], low, today };
}

export const summaryText = (today: { count: number; total: number }) =>
  `Today: ${today.count} sale${today.count === 1 ? "" : "s"}, KES ${(today.total / 100).toLocaleString("en-KE")}`;

// A finished repeating reminder moves to its next time in the future.
export async function finishReminder(r: Reminder) {
  let change: { done: boolean } | { due_at: string } = { done: true };
  if (r.repeat !== "none") {
    const step = (r.repeat === "daily" ? 1 : 7) * 86400000;
    let next = new Date(r.due_at).getTime();
    do next += step;
    while (next <= Date.now());
    change = { due_at: new Date(next).toISOString() };
  }
  const { error } = await createClient().from("nexus_reminders").update(change).eq("id", r.id);
  if (error) throw new Error("Could not update the reminder.");
}
