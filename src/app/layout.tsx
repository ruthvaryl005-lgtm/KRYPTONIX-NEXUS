import { CallCenter } from "@/components/call-bar";
import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "KRYPTONIX-NEXUS",
  description: "Smart POS Terminal & Inventory System — Built by Nappier Girl",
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
        <main>{children}<CallCenter /></main>
      </body>
    </html>
  );
}
