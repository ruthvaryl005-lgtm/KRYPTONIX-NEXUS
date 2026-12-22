"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/pos", label: "POS Terminal" },
];

export default function Navbar() {
  const pathname = usePathname();
  const isPosActive = pathname.startsWith("/pos");

  return (
    <header className="sticky top-0 z-40 border-b border-amber-500/25 bg-[#09080d]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <Link
            href="/"
            className="group flex items-center gap-2.5 focus:outline-none"
          >
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-amber-500 via-sky-300 to-violet-300 shadow-[0_0_12px_rgba(245,158,11,0.75)]" />
            <span className="gold-foil-text text-sm font-bold tracking-[0.22em] uppercase sm:text-base">
              KRYPTONIX-NEXUS
            </span>
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium tracking-wide transition sm:text-sm ${
                    isActive
                      ? "border border-amber-400/50 bg-amber-500/15 text-amber-200 shadow-[0_0_16px_rgba(217,119,6,0.2)]"
                      : "border border-transparent text-slate-300 hover:border-sky-300/30 hover:bg-sky-400/10 hover:text-sky-200"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 text-[11px] sm:text-xs">
          {isPosActive && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              POS LIVE
            </span>
          )}

          <span className="goldShimmerSweep glitterTwinkle relative overflow-hidden rounded-full border border-violet-300/35 bg-gradient-to-r from-violet-500/15 via-amber-500/15 to-violet-500/15 px-3 py-1 text-violet-100 shadow-[0_0_18px_rgba(167,139,250,0.18)]">
            <span className="relative z-10 inline-block font-medium tracking-wide">
              Built by Nappier Girl
            </span>
          </span>
        </div>
      </div>
    </header>
  );
}
