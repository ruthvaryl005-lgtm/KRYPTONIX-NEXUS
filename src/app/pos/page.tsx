"use client";

import React, { useState, useEffect } from "react";
import { Search, ShoppingCart, Plus, Minus, Trash2, X, CheckCircle2 } from "lucide-react";

interface Product {
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
}

interface CartItem {
  product: Product;
  quantity: number;
}

const PRODUCTS: Product[] = [
  { sku: "COF-001", name: "Espresso Beans 500g", category: "Beverages", price: 1450, stock: 18 },
  { sku: "MUG-004", name: "Ceramic Mug", category: "Merch", price: 650, stock: 30 },
  { sku: "SNK-012", name: "Roasted Cashews 250g", category: "Snacks", price: 800, stock: 12 },
];

const CATEGORIES = ["ALL", "Beverages", "Merch", "Snacks"];

const SUBTITLE_GLITTERS = [
  { top: "16%", left: "6%", size: 4, color: "#F3DF9E", dur: "1.8s", delay: "0s" },
  { top: "74%", left: "14%", size: 5, color: "#BAE6FD", dur: "2.3s", delay: "0.4s" },
  { top: "22%", left: "27%", size: 4, color: "#F5D0FE", dur: "2.0s", delay: "0.8s" },
  { top: "70%", left: "44%", size: 3, color: "#E8C97A", dur: "1.7s", delay: "0.2s" },
  { top: "18%", left: "62%", size: 5, color: "#FFF3C4", dur: "2.2s", delay: "0.6s" },
  { top: "76%", left: "77%", size: 4, color: "#C4B5FD", dur: "2.4s", delay: "1.1s" },
  { top: "24%", left: "92%", size: 4, color: "#BAE6FD", dur: "1.9s", delay: "0.5s" },
];

export default function POSPage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [glitterActive, setGlitterActive] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<{ total: number; items: number } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 2200);
    return () => clearTimeout(t);
  }, [notice]);

  const filteredProducts = PRODUCTS.filter((p) => {
    const matchesCategory = selectedCategory === "ALL" || p.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  const addToCart = (product: Product) => {
    setLastReceipt(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.sku === product.sku);
      if (existing) {
        if (existing.quantity >= product.stock) {
          setNotice(`Max stock (${product.stock}) reached for ${product.sku}`);
          return prev;
        }
        return prev.map((item) =>
          item.product.sku === product.sku
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (sku: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.sku === sku) {
            const newQty = item.quantity + delta;
            if (newQty <= 0) return null;
            if (newQty > item.product.stock) {
              setNotice(`Only ${item.product.stock} left in stock`);
              return item;
            }
            return { ...item, quantity: newQty };
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const tax = Math.round(subtotal * 0.16);
  const total = subtotal + tax;
  const totalItems = cart.reduce((s, i) => s + i.quantity, 0);

  const handleCharge = () => {
    if (cart.length === 0) return;
    setLastReceipt({ total, items: totalItems });
    setCart([]);
    setNotice(`Charged KES ${total.toLocaleString()} (preview)`);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_#251d38_0%,_#0c0a12_55%,_#060509_100%)] text-gray-100 flex flex-col font-sans px-4 py-6">
      <div className="max-w-md mx-auto w-full flex flex-col gap-5">
        <header className="text-center space-y-2">
          <h1 className="text-2xl font-bold tracking-wide gold-foil-text">
            KRYPTONIX-NEXUS POS
          </h1>

          {/* Glitters & Golden Shimmer surrounding "Built by Nappier Girl" */}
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

        {notice && (
          <div className="rounded-xl px-3.5 py-2.5 text-xs font-medium bg-[#181526] border border-[#E8C97A]/60 text-[#F3DF9E] flex items-center gap-2 shadow-lg">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#7DD3FC]" />
            <span>{notice}</span>
          </div>
        )}

        <div className="relative">
          <Search className="absolute left-4 top-3.5 w-4 h-4 text-[#C89B3C]" />
          <input
            type="text"
            placeholder="Search name or SKU..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#15121e]/90 border border-[#3e3754] focus:border-[#7DD3FC]/70 rounded-full pl-11 pr-10 py-3 text-sm text-gray-100 placeholder-gray-400 focus:outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery("")}
              className="absolute right-3.5 top-3 text-gray-400 hover:text-[#BAE6FD]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-5 py-2 rounded-full text-xs font-semibold tracking-wide transition-all duration-200 whitespace-nowrap ${
                  active
                    ? "bg-gradient-to-b from-[#3b4f7a] via-[#4b3b6e] to-[#261f38] text-[#E0F2FE] border border-[#C89B3C]/90 shadow-[0_0_16px_rgba(125,211,252,0.28)]"
                    : "bg-[#16131f] text-[#DCEEFB] border border-[#353047] hover:border-[#7DD3FC]/50"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3.5">
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-[#353047] bg-[#15121e]/80 p-6 text-center text-xs text-gray-400">
              No products match &ldquo;{searchQuery}&rdquo; in {selectedCategory}.
            </div>
          ) : (
            filteredProducts.map((p) => (
              <button
                key={p.sku}
                onClick={() => addToCart(p)}
                className="group relative w-full text-left rounded-2xl p-[1px] bg-gradient-to-r from-[#8A621E] via-[#C89B3C] to-[#7DD3FC]/70 shadow-[0_8px_24px_rgba(0,0,0,0.65)] active:scale-[0.99] transition-transform"
              >
                <div className="rounded-2xl px-4 py-3.5 bg-[linear-gradient(180deg,_#1b1824_0%,_#221b30_62%,_#2d223d_100%)] group-hover:brightness-110 transition-all">
                  <span className="block text-[11px] font-medium tracking-wider text-[#BAE6FD]/85 uppercase mb-1">
                    {p.sku}
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-white">
                      {p.name}
                    </span>
                    <span className="text-base font-bold gold-foil-text whitespace-nowrap">
                      KES {p.price.toLocaleString()}
                    </span>
                  </div>
                  <span className="block text-xs text-[#F5D0FE]/85 mt-1">
                    {p.stock} left
                  </span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="rounded-3xl p-[1px] bg-gradient-to-b from-[#C89B3C]/75 via-[#7DD3FC]/35 to-[#8A621E]/70 shadow-[0_12px_36px_rgba(0,0,0,0.8)]">
          <div className="rounded-3xl p-5 bg-[linear-gradient(180deg,_#1c1826_0%,_#14111c_52%,_#20182b_100%)] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-[#C89B3C]" />
                <span className="text-base font-bold text-white">
                  Cart ({totalItems})
                </span>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-xs text-[#F5D0FE]/85 hover:text-white flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-[#BAE6FD]/75 py-2">
                {lastReceipt
                  ? `Last preview order: ${lastReceipt.items} item(s) — KES ${lastReceipt.total.toLocaleString()}.`
                  : "Tap a product above to start an order."}
              </p>
            ) : (
              <div className="flex flex-col gap-2 py-1">
                {cart.map((item) => (
                  <div
                    key={item.product.sku}
                    className="flex items-center justify-between text-xs text-gray-200"
                  >
                    <span>
                      {item.product.name} - KES {item.product.price.toLocaleString()} ({item.quantity})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => updateQuantity(item.product.sku, -1)}
                        className="w-5 h-5 rounded bg-[#282438] hover:bg-[#373854] flex items-center justify-center text-[#BAE6FD]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => updateQuantity(item.product.sku, 1)}
                        className="w-5 h-5 rounded bg-[#282438] hover:bg-[#373854] flex items-center justify-center text-[#BAE6FD]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-white/10 text-sm">
              <div className="flex justify-between text-gray-300">
                <span>Subtotal</span>
                <span>KES {subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-gray-300">
                <span>Tax (16%)</span>
                <span>KES {tax.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-white pt-1">
                <span>Total</span>
                <span className="gold-foil-text">KES {total.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCharge}
              disabled={cart.length === 0}
              className={`mt-2 w-full py-3.5 rounded-xl font-bold text-base tracking-wide transition-all duration-200 ${
                cart.length > 0
                  ? "gold-shimmer-bar bg-gradient-to-b from-[#E8C97A] via-[#C89B3C] to-[#8A621E] text-[#120E18] shadow-[0_0_24px_rgba(200,155,60,0.4)] active:scale-[0.98]"
                  : "bg-gradient-to-b from-[#9E7328]/35 to-[#5C4115]/35 text-white/55 border border-[#C89B3C]/30 cursor-not-allowed"
              }`}
            >
              Charge KES {total.toLocaleString()}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
