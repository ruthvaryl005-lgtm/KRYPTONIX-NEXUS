"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { finishReminder, loadFlow, summaryText, type Reminder } from "@/lib/flow";

type Flow = Awaited<ReturnType<typeof loadFlow>>;
const card = "rounded-2xl border border-amber-500/30 bg-[#140d1d] p-4";
const input = "w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-sm text-white";
const gold = "rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-black";

export default function FlowPage() {
  const [flow, setFlow] = useState<Flow | null>(null);
  const [level, setLevel] = useState("5");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [repeat, setRepeat] = useState("none");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [canAsk, setCanAsk] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await loadFlow();
      setFlow(data);
      setLevel(String(data.lowStock));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Flow.");
    }
  }, []);

  useEffect(() => {
    load();
    setCanAsk("Notification" in window && Notification.permission === "default");
    window.addEventListener("nexus-flow-changed", load);
    return () => window.removeEventListener("nexus-flow-changed", load);
  }, [load]);

  // Tell the on-screen alerts to check again.
  const changed = () => window.dispatchEvent(new Event("nexus-flow-changed"));

  async function save(lowStock: number, dailySummary: boolean) {
    setError("");
    setNote("");
    if (!Number.isInteger(lowStock) || lowStock < 0 || lowStock > 100000) return setError("Enter a whole number, 0 or more.");
    const db = createClient();
    const { data } = await db.auth.getUser();
    const result = await db.from("nexus_flow_settings")
      .upsert({ user_id: data.user?.id, low_stock: lowStock, daily_summary: dailySummary });
    if (result.error) return setError("Could not save.");
    setNote("Saved.");
    changed();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const due = new Date(when);
    if (!title.trim() || Number.isNaN(due.getTime())) return setError("Enter what to remember and when.");
    const { error } = await createClient().from("nexus_reminders")
      .insert({ title: title.trim(), due_at: due.toISOString(), repeat });
    if (error) return setError("Could not save the reminder.");
    setTitle("");
    setWhen("");
    changed();
  }

  async function remove(r: Reminder) {
    if (!window.confirm(`Delete "${r.title}"?`)) return;
    const { error } = await createClient().from("nexus_reminders").delete().eq("id", r.id);
    if (error) return setError("Could not delete it.");
    changed();
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Flow</h1>
      <p className="text-sm text-slate-300">Alerts show while the app is open.</p>
      {canAsk && (
        <button type="button" className={gold} onClick={() => Notification.requestPermission().then(() => setCanAsk(false))}>
          Turn on alerts
        </button>
      )}
      {error && <p className="text-sm text-red-300">{error}</p>}
      {flow && (
        <>
          <div className={card}>
            <p className="font-semibold text-amber-200">Daily sales summary</p>
            <p className="text-sm text-slate-200">{flow.today ? summaryText(flow.today) : "Create a store in POS to see sales."}</p>
            <label className="mt-2 flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={flow.dailySummary} onChange={(e) => {
                setFlow({ ...flow, dailySummary: e.target.checked });
                save(flow.lowStock, e.target.checked);
              }} />
              Show it to me each day from 6pm
            </label>
          </div>
          <div className={card}>
            <p className="font-semibold text-amber-200">Low stock warning</p>
            <form className="mt-2 flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(Number(level), flow.dailySummary); }}>
              <label className="text-sm text-slate-300" htmlFor="level">Warn me at</label>
              <input id="level" type="number" min="0" step="1" required value={level} onChange={(e) => setLevel(e.target.value)} className={`${input} !w-24`} />
              <button className={gold}>Save</button>
            </form>
            {note && <p className="mt-1 text-xs text-emerald-300">{note}</p>}
            {flow.low.length === 0 && <p className="mt-2 text-sm text-slate-400">Nothing is low.</p>}
            {flow.low.map((p, i) => <p key={i} className="mt-1 text-sm text-slate-200">{p.name}: {p.stock} left</p>)}
          </div>
          <div className={card}>
            <p className="font-semibold text-amber-200">Reminders</p>
            <form onSubmit={add} className="mt-2 space-y-2">
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required placeholder="What should I remind you?" className={input} />
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} required aria-label="When" className={input} />
              <select value={repeat} onChange={(e) => setRepeat(e.target.value)} aria-label="Repeat" className={input}>
                <option value="none">Once</option>
                <option value="daily">Every day</option>
                <option value="weekly">Every week</option>
              </select>
              <button className={gold}>Add reminder</button>
            </form>
            {flow.reminders.map((r) => (
              <div key={r.id} className="mt-3 flex items-center gap-2 border-t border-white/10 pt-3 text-sm">
                <span className="min-w-0 flex-1 break-words text-slate-100">
                  {r.title}
                  <br />
                  <span className="text-xs text-slate-400">
                    {new Date(r.due_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}
                    {r.repeat !== "none" ? `, ${r.repeat}` : ""}
                  </span>
                </span>
                <button type="button" onClick={() => finishReminder(r).then(changed, () => setError("Could not update it."))} className="rounded-lg border border-amber-400/50 px-2 py-1 text-xs">Done</button>
                <button type="button" onClick={() => remove(r)} className="rounded-lg border border-red-400/50 px-2 py-1 text-xs text-red-200">Delete</button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
