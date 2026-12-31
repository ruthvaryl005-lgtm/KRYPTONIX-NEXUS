"use client";

import { useEffect, useState } from "react";

type Summary = {
  store: string | null;
  total: number;
  orders: number;
  capped: boolean;
  period: number;
  previous: number | null;
  days: [string, number][];
  methods: [string, number][];
  top: [string, { quantity: number; cents: number }][];
  low: { name: string; stock: number }[];
};

const kes = (cents: number) => `KES ${(cents / 100).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const card = "rounded-2xl border border-amber-500/30 bg-[#140d1d] p-4";

export default function InsightPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [question, setQuestion] = useState("");
  const [data, setData] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState(30);

  useEffect(() => {
    fetch(`/api/insight?days=${period}`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setSummary(body);
      })
      .catch((e) => setError(e.message || "Could not load your figures."));
  }, [period]);

  function download() {
    if (!summary) return;
    // A leading quote stops spreadsheets reading a name as a formula.
    const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [
      ["Day", "Sales (KES)"],
      ...summary.days.map(([day, v]) => [day, v / 100]),
      [],
      ["Best seller", "Sold", "Sales before tax (KES)"],
      ...summary.top.map(([name, v]) => [name, v.quantity, v.cents / 100]),
    ];
    const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexus-sales-${summary.period}-days.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setReply("");
    try {
      const res = await fetch("/api/ai/tool", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tool: "insight", prompt: question, data }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not analyse that.");
      setReply(body.reply);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not analyse that.");
    } finally {
      setBusy(false);
    }
  }

  const max = Math.max(1, ...(summary?.days?.map(([, v]) => v) ?? []));

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Insight</h1>
      {summary && !summary.store && <p className="text-sm text-slate-300">Create a store in POS to see sales figures.</p>}
      {summary?.store && (
        <>
          <div className="flex flex-wrap gap-2 text-xs">
            {[7, 30, 90].map((n) => (
              <button key={n} type="button" onClick={() => setPeriod(n)} className={`rounded-full border px-3 py-1 ${period === n ? "border-amber-400 bg-amber-400 text-black" : "border-amber-400/50"}`}>
                {n} days
              </button>
            ))}
            <button type="button" onClick={download} className="rounded-full border border-amber-400/50 px-3 py-1">Download CSV</button>
          </div>
          <div className={card}>
            <p className="text-sm text-slate-300">{summary.store}: paid sales, last {summary.period} days</p>
            <p className="text-2xl font-bold text-amber-200">{kes(summary.total)}</p>
            {summary.previous !== null && (
              <p className="text-sm text-slate-300">
                {summary.previous === 0
                  ? "No sales in the period before."
                  : `${summary.total >= summary.previous ? "Up" : "Down"} ${Math.abs(Math.round(((summary.total - summary.previous) / summary.previous) * 100))}% on the ${summary.period} days before.`}
              </p>
            )}
            <p className="text-sm text-slate-300">
              {summary.orders} orders{summary.capped ? " (only the latest 1,000 are counted)" : ""}
              {summary.methods.map(([m, v]) => ` · ${m}: ${kes(v)}`)}
            </p>
          </div>
          {summary.days.length > 0 && (
            <div className={card}>
              <p className="mb-2 font-semibold text-amber-200">Days with sales</p>
              {summary.days.map(([day, value]) => (
                <div key={day} className="mb-2 text-xs text-slate-300">
                  <div className="flex justify-between"><span>{day}</span><span>{kes(value)}</span></div>
                  <div className="h-2 rounded bg-amber-400" style={{ width: `${(value / max) * 100}%` }} />
                </div>
              ))}
            </div>
          )}
          <div className={card}>
            <p className="font-semibold text-amber-200">Best sellers</p>
            {summary.top.length === 0 && <p className="text-sm text-slate-400">No sales yet.</p>}
            {summary.top.map(([name, v]) => (
              <p key={name} className="text-sm text-slate-200">{name}: {v.quantity} sold, {kes(v.cents)} before tax</p>
            ))}
            <p className="mt-3 font-semibold text-amber-200">Low stock (5 or fewer)</p>
            {summary.low.length === 0 && <p className="text-sm text-slate-400">None.</p>}
            {summary.low.map((p, i) => (
              <p key={i} className="text-sm text-slate-200">{p.name}: {p.stock} left</p>
            ))}
          </div>
        </>
      )}
      <form onSubmit={ask} className={`${card} space-y-3`}>
        <p className="font-semibold text-amber-200">Ask about data</p>
        <p className="text-xs text-slate-400">
          Uses your store records, or your own data if you add some. It is sent to Google Gemini, so leave out private details.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          {["What should I restock first?", "Which product earns the most?", "How can I increase sales?"].map((q) => (
            <button key={q} type="button" onClick={() => setQuestion(q)} className="rounded-full border border-white/20 px-3 py-1">{q}</button>
          ))}
        </div>
        <textarea required maxLength={8000} rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Your question" className="w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-sm text-white" />
        <textarea maxLength={50000} rows={3} value={data} onChange={(e) => setData(e.target.value)} placeholder="Optional: paste your own data" className="w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-sm text-white" />
        <label className="block text-xs text-slate-300">
          Or choose a .csv or .txt file
          <input type="file" accept=".csv,.txt,text/csv,text/plain" className="mt-1 block" onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (file.size > 50000) return setError("Choose a file under 50 KB.");
            setData(await file.text());
          }} />
        </label>
        <button disabled={busy} className="rounded-xl bg-amber-400 px-5 py-2 text-sm font-bold text-black disabled:opacity-50">
          {busy ? "Analysing..." : "Analyse"}
        </button>
      </form>
      {error && <p className="text-sm text-red-300">{error}</p>}
      {reply && <p className={`${card} whitespace-pre-wrap text-sm leading-relaxed text-slate-100`}>{reply}</p>}
    </div>
  );
}
