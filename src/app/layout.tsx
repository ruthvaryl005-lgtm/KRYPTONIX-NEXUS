import { CallCenter } from "@/components/call-bar";
import { FlowWatcher } from "@/components/flow-watcher";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "KRYPTONIX-NEXUS",
  description: "Smart POS Terminal & Inventory System",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#07060a] text-slate-100 antialiased">
        <Navbar />
        <main>{children}<CallCenter /><FlowWatcher /></main>
      </body>
    </html>
  );
}
