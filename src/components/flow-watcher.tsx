"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { finishReminder, loadFlow, nairobiNow, summaryText, type Reminder } from "@/lib/flow";

type Alert = { key: string; text: string; reminder?: Reminder };

// Remembers what was already shown, so an alert does not come back every minute.
const seen = (key: string) => {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
};
const mark = (key: string) => {
  try {
    localStorage.setItem(key, "1");
  } catch {}
};

export function FlowWatcher() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const notified = useRef(new Set<string>());

  const check = useCallback(async () => {
    const { data } = await createClient().auth.getSession();
    const user = data.session?.user.id;
    if (!user) return setAlerts([]);
    const flow = await loadFlow().catch(() => null);
    if (!flow) return;
    const now = nairobiNow();
    const day = now.slice(0, 10);
    const found: Alert[] = flow.reminders
      .filter((r) => new Date(r.due_at).getTime() <= Date.now())
      .map((r) => ({ key: `kx-rem:${r.id}:${r.due_at}`, text: `Reminder: ${r.title}`, reminder: r }));
    if (flow.low.length)
      found.push({
        key: `kx-low:${user}:${day}:${flow.low.map((p) => p.name).join("|")}`,
        text: `Low stock: ${flow.low.slice(0, 3).map((p) => `${p.name} (${p.stock})`).join(", ")}${flow.low.length > 3 ? ` and ${flow.low.length - 3} more` : ""}`,
      });
    // The summary appears from 6pm.
    if (flow.dailySummary && flow.today?.count && Number(now.slice(11, 13)) >= 18)
      found.push({ key: `kx-day:${user}:${day}`, text: summaryText(flow.today) });
    const open = found.filter((a) => a.reminder || !seen(a.key));
    setAlerts(open);
    if (document.hidden && "Notification" in window && Notification.permission === "granted") {
      const worker = await navigator.serviceWorker?.ready;
      for (const a of open) {
        if (notified.current.has(a.key)) continue;
        notified.current.add(a.key);
        worker?.showNotification("KRYPTONIX NEXUS", { body: a.text, tag: a.key });
      }
    }
  }, []);

  useEffect(() => {
    check();
    const timer = setInterval(check, 60000);
    window.addEventListener("nexus-flow-changed", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("nexus-flow-changed", check);
    };
  }, [check]);

  async function close(a: Alert) {
    if (a.reminder) await finishReminder(a.reminder).catch(() => {});
    else mark(a.key);
    setAlerts((list) => list.filter((x) => x.key !== a.key));
    window.dispatchEvent(new Event("nexus-flow-changed"));
  }

  if (!alerts.length) return null;
  return (
    <div className="fixed inset-x-3 top-16 z-50 mx-auto max-h-[50vh] max-w-xl space-y-2 overflow-y-auto">
      {alerts.map((a) => (
        <div key={a.key} role="status" className="flex items-center gap-2 rounded-xl border border-amber-400/60 bg-[#1b1426] p-3 text-sm text-amber-100 shadow-lg">
          <Link href="/flow" className="min-w-0 flex-1 break-words">{a.text}</Link>
          <button type="button" onClick={() => close(a)} className="rounded-lg border border-amber-400/50 px-3 py-1">
            {a.reminder ? "Done" : "OK"}
          </button>
        </div>
      ))}
    </div>
  );
}
