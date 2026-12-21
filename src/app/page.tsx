"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Package,
  Receipt,
  TrendingUp,
  AlertTriangle,
  Sparkles,
} from "lucide-react";

const SUBTITLE_GLITTERS = [
  { top: "16%", left: "6%", size: 4, color: "#F3DF9E", dur: "1.8s", delay: "0s" },
  { top: "74%", left: "14%", size: 5, color: "#BAE6FD", dur: "2.3s", delay: "0.4s" },
  { top: "22%", left: "27%", size: 4, color: "#F5D0FE", dur: "2.0s", delay: "0.8s" },
  { top: "70%", left: "44%", size: 3, color: "#E8C97A", dur: "1.7s", delay: "0.2s" },
  { top: "18%", left: "62%", size: 5, color: "#FFF3C4", dur: "2.2s", delay: "0.6s" },
  { top: "76%", left: "77%", size: 4, color: "#C4B5FD", dur: "2.4s", delay: "1.1s" },
  { top: "24%", left: "92%", size: 4, color: "#BAE6FD", dur: "1.9s", delay: "0.5s" },
];

const KPIS = [
  { label: "Today's Sales", value: "KES 18,450", delta: "+14.2%", icon: TrendingUp },
  { label: "Orders", value: "12", delta: "3 pending", icon: Receipt },
  { label: "Low Stock", value: "1 SKU", delta: "SNK-012", icon: AlertTriangle },
  { label: "Avg Ticket", value: "KES 1,537", delta: "Incl. 16% VAT", icon: CreditCard },
];

const RECENT_ORDERS = [
  { id: "ORD-1042", items: "Espresso Beans 500g ×2", total: "KES 3,364", method: "M-Pesa", status: "Paid" },
  { id: "ORD-1041", items: "Ceramic Mug ×1", total: "KES 754", method: "Cash", status: "Paid" },
  { id: "ORD-1040", items: "Roasted Cashews 250g ×3", total: "KES 2,784", method: "Card", status: "Paid" },
];

export default function HomeDashboardPage() {
  const [glitterActive, setGlitterActive] = useState(true);

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#251d38_0%,_#0c0a12_55%,_#060509_100%)] text-gray-100 flex flex-col font-sans px-4 py-6">
      <div className="max-w-md mx-auto w-full flex flex-col gap-5">
        {/* Header */}
        <header className="text-center space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#BAE6FD]/80">
            Command Overview
          </p>
          <h1 className="text-2xl font-bold tracking-wide gold-foil-text">
            KRYPTONIX-NEXUS
          </h1>

          <div className="inline-flex items-center gap-2 mx-auto">
            <div
              className={`relative rounded-full p-[1px] bg-gradient-to-r from-[#9E7328] via-[#E8C97A] to-[#7DD3FC] ${
                glitterActive ? "gold-shimmer-bar" : ""
              }`}
            >
              <div className="relative overflow-hidden rounded-full px-5 py-1.5 bg-[linear-gradient(120deg,_#171322_0%,_#221b33_55%,_#1a2234_100%)]">
                {glitterActive &&
                  SUBTITLE_GLITTERS.map((g, idx) => (
                    <span
                      key={idx}
                      className="glitter-spark"
                      style={
                        {
                          top: g.top,
                          left: g.left,
                          width: `${g.size}px`,
                          height: `${g.size}px`,
                          backgroundColor: g.color,
                          boxShadow: `0 0 8px ${g.color}`,
                          "--dur": g.dur,
                          "--delay": g.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                <p className="relative z-10 text-sm font-medium bg-gradient-to-r from-[#BAE6FD] via-[#F5D0FE] to-[#C4B5FD] bg-clip-text text-transparent tracking-wide">
                  Built by Nappier Girl
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGlitterActive((v) => !v)}
              className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#15121e] text-[#BAE6FD] border border-[#7DD3FC]/40 hover:border-[#E8C97A] transition-colors"
            >
              {glitterActive ? "Pause" : "Play"}
            </button>
          </div>
        </header>

        {/* Primary POS Launch Card */}
        <Link
          href="/pos"
          className="group relative rounded-2xl p-[1px] bg-gradient-to-r from-[#9E7328] via-[#E8C97A] to-[#7DD3FC] shadow-[0_10px_28px_rgba(0,0,0,0.7)] active:scale-[0.99] transition-transform"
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

        {/* KPI Grid */}
        <section className="grid grid-cols-2 gap-3">
          {KPIS.map((kpi) => {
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
                  <p className="text-[11px] text-[#F5D0FE]/80">{kpi.delta}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Recent Orders */}
        <section className="rounded-3xl p-[1px] bg-gradient-to-b from-[#C89B3C]/70 via-[#7DD3FC]/30 to-[#8A621E]/65 shadow-[0_12px_32px_rgba(0,0,0,0.75)]">
          <div className="rounded-3xl p-4 bg-[linear-gradient(180deg,_#1c1826_0%,_#14111c_60%,_#1f1729_100%)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-wide text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-[#C89B3C]" />
                Recent Preview Orders
              </h2>
              <span className="text-[11px] text-[#BAE6FD]/80">Mock data</span>
            </div>

            <div className="divide-y divide-white/10">
              {RECENT_ORDERS.map((order) => (
                <div key={order.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {order.id} · {order.items}
                    </p>
                    <p className="text-[11px] text-[#C4B5FD]/85">
                      {order.method} · {order.status}
                    </p>
                  </div>
                  <span className="text-xs font-bold gold-foil-text whitespace-nowrap">
                    {order.total}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
