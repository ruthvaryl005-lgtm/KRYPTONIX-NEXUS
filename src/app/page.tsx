"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  TrendingUp,
  Receipt,
  AlertTriangle,
  CreditCard,
} from "lucide-react";

type PosProduct = {
  id: string;
  sku?: string;
  name: string;
  price?: number | string;
  stock?: number;
  stockQty?: number;
};

type PosOrderItem = {
  name?: string;
  quantity?: number;
  product?: { name?: string };
};

type PosOrder = {
  id: string;
  orderNumber?: string;
  status?: string;
  total?: number | string;
  totalAmount?: number | string;
  createdAt?: string;
  items?: PosOrderItem[];
};

const toNum = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const formatKes = (amount: number) =>
  `KES ${Math.round(amount).toLocaleString("en-KE")}`;

export default function OverviewPage() {
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [orders, setOrders] = useState<PosOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [sourceLabel, setSourceLabel] = useState<"Live DB" | "Syncing">("Syncing");

  async function loadDashboard() {
    setSourceLabel("Syncing");
    try {
      const [prodRes, ordRes] = await Promise.all([
        fetch("/api/pos/products", { cache: "no-store" }),
        fetch("/api/pos/orders", { cache: "no-store" }),
      ]);

      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(Array.isArray(prodData) ? prodData : prodData.products ?? []);
      }

      if (ordRes.ok) {
        const ordData = await ordRes.json();
        setOrders(Array.isArray(ordData) ? ordData : ordData.orders ?? []);
      }

      setSourceLabel("Live DB");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const orderTotals = orders.map((o) => toNum(o.total ?? o.totalAmount));
  const totalSales = orderTotals.reduce((sum, n) => sum + n, 0);
  const orderCount = orders.length;
  const pendingCount = orders.filter(
    (o) => (o.status ?? "").toUpperCase() === "PENDING"
  ).length;
  const avgTicket = orderCount > 0 ? totalSales / orderCount : 0;

  const lowStockProducts = products.filter((p) => {
    const qty = toNum(p.stock ?? p.stockQty);
    return qty <= 5;
  });
  const lowestSku =
    lowStockProducts[0]?.sku ?? lowStockProducts[0]?.name ?? "All healthy";

  const kpis = [
    {
      label: "Total Sales",
      value: loading ? "..." : formatKes(totalSales),
      delta: `${orderCount} settled`,
      icon: TrendingUp,
    },
    {
      label: "Orders",
      value: loading ? "..." : String(orderCount),
      delta: `${pendingCount} pending`,
      icon: Receipt,
    },
    {
      label: "Low Stock",
      value: loading ? "..." : `${lowStockProducts.length} SKU`,
      delta: lowestSku,
      icon: AlertTriangle,
    },
    {
      label: "Avg Ticket",
      value: loading ? "..." : formatKes(avgTicket),
      delta: "Incl. 16% VAT",
      icon: CreditCard,
    },
  ];

  return (
    <main className="space-y-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="kryptonix-shimmer relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-[#E8C97A]/50 bg-[#15131D]/90 px-4 py-1.5 text-xs font-semibold tracking-wider text-[#BAE6FD] shadow-[0_0_18px_rgba(232,201,122,0.28)]">
          <span className="text-[#E8C97A]">✦</span>
          <span className="bg-gradient-to-r from-[#E2E8F0] via-[#E8C97A] to-[#BAE6FD] bg-clip-text text-transparent">
            Developed by Nappier Girl
          </span>
          <span className="text-[#BAE6FD]">✦</span>
        </div>
      </div>
      <Link
        href="/pos"
        className="group relative block rounded-2xl p-[1px] bg-gradient-to-r from-[#9E7328] via-[#E8C97A] to-[#7DD3FC] shadow-[0_10px_28px_rgba(0,0,0,0.7)] active:scale-[0.99] transition-transform"
      >
        <div className="gold-shimmer-bar rounded-2xl px-4 py-4 bg-[linear-gradient(125deg,_#1b1629_0%,_#241d38_55%,_#1a2438_100%)] flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#BAE6FD]">
              <Sparkles className="w-3.5 h-3.5 text-[#E8C97A]" />
              <span>Register Ready</span>
            </div>
            <p className="text-lg font-bold text-white">Open POS Terminal</p>
            <p className="text-xs text-[#F5D0FE]/85">
              Search SKUs, manage cart &amp; charge KES
            </p>
          </div>
          <span className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#E8C97A] via-[#C89B3C] to-[#8A621E] text-[#120E18] flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
            <ArrowRight className="w-5 h-5" />
          </span>
        </div>
      </Link>

      <section className="grid grid-cols-2 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-2xl p-[1px] bg-gradient-to-b from-[#C89B3C]/65 via-[#7DD3FC]/25 to-[#353047]"
            >
              <div className="rounded-2xl p-3.5 bg-[linear-gradient(180deg,_#1b1824_0%,_#14111c_100%)] h-full flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-xs text-[#BAE6FD]/85">
                  <span>{kpi.label}</span>
                  <Icon className="w-4 h-4 text-[#C89B3C]" />
                </div>
                <p className="text-lg font-bold gold-foil-text">{kpi.value}</p>
                <p className="text-[11px] text-[#F5D0FE]/80 truncate">
                  {kpi.delta}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="rounded-3xl p-[1px] bg-gradient-to-b from-[#C89B3C]/70 via-[#7DD3FC]/30 to-[#8A621E]/65 shadow-[0_12px_32px_rgba(0,0,0,0.75)]">
        <div className="rounded-3xl p-4 bg-[linear-gradient(180deg,_#1b1726_0%,_#120f1a_100%)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Recent Orders</h2>
            <button
              type="button"
              onClick={loadDashboard}
              className="text-[11px] px-2.5 py-1 rounded-full border border-[#C89B3C]/50 text-[#E8C97A]"
            >
              {sourceLabel} · Refresh
            </button>
          </div>

          {loading ? (
            <p className="text-xs text-[#BAE6FD]/75">Loading orders...</p>
          ) : orders.length === 0 ? (
            <p className="text-xs text-[#BAE6FD]/75">
              No orders yet. Settle one in POS to populate this feed.
            </p>
          ) : (
            <div className="space-y-2">
              {orders.slice(0, 5).map((order) => {
                return (
                  <div
                    key={order.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs text-[#BAE6FD]/90"
                  >
                    <span>Order #{order.id} · {order.status} ✨</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
