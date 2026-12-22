"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Overview", shortLabel: "Overview" },
  { href: "/pos", label: "POS Terminal", shortLabel: "POS" },
  { href: "/chats", label: "Chats", shortLabel: "Chats" },
  { href: "/ai", label: "AI Assistance", shortLabel: "AI" },
];

export default function Navbar() {
  const pathname = usePathname();
  const isPos = pathname.startsWith("/pos");

  return (
    <header className="sticky top-0 z-50 overflow-x-clip border-b border-amber-500/20 bg-[#0b0910]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 px-2.5 sm:h-16 sm:gap-3 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2.5"
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-400/40 bg-amber-500/10 shadow-[0_0_16px_rgba(251,191,36,0.2)] sm:h-9 sm:w-9">
            <svg
              viewBox="0 0 32 32"
              className="h-4 w-4 text-amber-100 sm:h-5 sm:w-5"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="16"
                cy="16"
                r="13.5"
                stroke="currentColor"
                strokeOpacity="0.35"
                strokeWidth="1.2"
              />
              <path
                d="M10 8.5V23.5M10 16L21.5 8.5M13.5 13.8L22 23.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className="kryptonix-glitter absolute inset-0"
              aria-hidden="true"
            />
          </span>
          <span className="hidden truncate whitespace-nowrap text-[11px] font-semibold tracking-wider text-amber-100 sm:inline sm:text-sm sm:tracking-widest">
            KRYPTONIX-NEXUS
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <nav className="flex shrink-0 items-center gap-1">
            {navItems.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative shrink-0 whitespace-nowrap overflow-hidden rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    active
                      ? "kryptonix-shimmer border border-amber-400/40 bg-amber-500/15 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.18)]"
                      : "border border-transparent text-slate-400 hover:border-amber-500/20 hover:text-amber-100"
                  }`}
                >
                  <span className="md:hidden">{item.shortLabel}</span>
                  <span className="hidden md:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {isPos && (
            <span className="relative hidden shrink-0 whitespace-nowrap items-center gap-1.5 overflow-hidden rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 lg:inline-flex">
              <span
                className="kryptonix-glitter absolute inset-0"
                aria-hidden="true"
              />
              <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <span className="relative">POS LIVE</span>
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
