"use client";

import { useMemo, useState } from "react";

export type CartProduct = {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
};

export type CartLine = {
  product: CartProduct;
  quantity: number;
};

export type PaymentMethod = "CASH" | "MPESA" | "CARD";

export type SettledOrder = {
  id: string;
  createdAt: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  paymentMethod?: PaymentMethod;
  status?: "PENDING" | "PAID" | "FAILED";
  items: Array<{
    productId: string;
    name: string;
    unitPriceCents: number;
    quantity: number;
    lineTotalCents: number;
  }>;
};

type Props = {
  storeId: string | null;
  cart: CartLine[];
  onUpdateQty: (productId: string, nextQty: number) => void;
  onClearCart: () => void;
  onOrderSettled: (order: SettledOrder) => void;
  taxRate?: number;
};

function formatKesFromCents(cents: number) {
  const amount = Math.round(cents / 100);
  return `KES ${amount.toLocaleString("en-KE")}`;
}

export function PosCartSheet({
  storeId,
  cart,
  onUpdateQty,
  onClearCart,
  onOrderSettled,
  taxRate = 0.16,
}: Props) {
  const [open, setOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SettledOrder | null>(null);

  const totals = useMemo(() => {
    const count = cart.reduce((sum, line) => sum + line.quantity, 0);
    const subtotalCents = cart.reduce(
      (sum, line) => sum + line.product.priceCents * line.quantity,
      0
    );
    const taxCents = Math.round(subtotalCents * taxRate);
    const totalCents = subtotalCents + taxCents;
    return { count, subtotalCents, taxCents, totalCents };
  }, [cart, taxRate]);


  async function handleSettleOrder() {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/pos/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          storeId,
          paymentMethod: paymentMethod.toLowerCase(),
          items: cart.map((line) => ({
            productId: line.product.id,
            quantity: line.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Settlement failed.");
      }

      // Build the receipt from the cart; the database reply has its own shape.
      const settled: SettledOrder = {
        id: String(data.order?.id ?? data.order),
        createdAt: new Date().toISOString(),
        ...totals,
        paymentMethod,
        items: cart.map((line) => ({
          productId: line.product.id,
          name: line.product.name,
          unitPriceCents: line.product.priceCents,
          quantity: line.quantity,
          lineTotalCents: line.product.priceCents * line.quantity,
        })),
      };

      setReceipt(settled);
      onClearCart();
      onOrderSettled(settled);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not settle order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (totals.count === 0 && !receipt) {
    return null;
  }

  return (
    <>
      {/* Sticky Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-amber-500/30 bg-[#0b090f]/95 py-3 pl-16 pr-4 sm:px-4 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-zinc-400">
              {totals.count > 0 ? `${totals.count} in cart` : "Last receipt ready"}
            </p>
            <p className="text-lg font-semibold text-amber-300">
              {totals.count > 0
                ? formatKesFromCents(totals.totalCents)
                : receipt
                ? formatKesFromCents(receipt.totalCents)
                : "KES 0"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {receipt && totals.count === 0 && (
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2.5 text-sm font-medium text-emerald-300"
              >
                View Receipt
              </button>
            )}
            {totals.count > 0 && (
              <button
                type="button"
                onClick={() => {
                  setReceipt(null);
                  setOpen(true);
                }}
                className="rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-semibold text-black"
              >
                Settlement Sheet
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Slide-up Settlement / Receipt Sheet */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-amber-500/30 bg-[#120e19] p-5 text-zinc-100">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-amber-400">
                  {receipt ? "Order Settled" : "Cart & Settlement"}
                </p>
                <h2 className="text-xl font-bold">
                  {receipt ? receipt.id : "Review Register Cart"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300"
              >
                Close
              </button>
            </div>

            {receipt ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-sm">
                  <div className="flex justify-between text-emerald-300">
                    <span>Status</span>
                    <span className="font-semibold">201 PAID ({receipt.paymentMethod ?? "CASH"})</span>
                  </div>
                  <div className="mt-1 flex justify-between text-zinc-400">
                    <span>Timestamp</span>
                    <span>{new Date(receipt.createdAt).toLocaleString()}</span>
                  </div>

                </div>

                <div className="divide-y divide-zinc-800 rounded-2xl border border-zinc-800 bg-[#0b090f] px-4">
                  {receipt.items.map((item) => (
                    <div key={item.productId} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-zinc-400">
                          {item.quantity} × {formatKesFromCents(item.unitPriceCents)}
                        </p>
                      </div>
                      <p className="font-semibold text-amber-300">
                        {formatKesFromCents(item.lineTotalCents)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 rounded-2xl border border-zinc-800 bg-[#0b090f] p-4 text-sm">
                  <div className="flex justify-between text-zinc-400">
                    <span>Subtotal</span>
                    <span>{formatKesFromCents(receipt.subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>VAT (16%)</span>
                    <span>{formatKesFromCents(receipt.taxCents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-800 pt-2 text-base font-bold text-amber-300">
                    <span>Total Paid</span>
                    <span>{formatKesFromCents(receipt.totalCents)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setReceipt(null);
                    setOpen(false);
                  }}
                  className="w-full rounded-xl bg-amber-400 py-3 text-sm font-semibold text-black"
                >
                  Done — Back to Register
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="divide-y divide-zinc-800 rounded-2xl border border-zinc-800 bg-[#0b090f] px-4">
                  {cart.map((line) => (
                    <div
                      key={line.product.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{line.product.name}</p>
                        <p className="text-xs text-zinc-400">
                          {line.product.sku} · {formatKesFromCents(line.product.priceCents)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(line.product.id, line.quantity - 1)}
                          className="h-8 w-8 rounded-lg border border-zinc-700 bg-zinc-900 text-sm font-bold"
                        >
                          −
                        </button>
                        <span className="w-6 text-center text-sm font-semibold">
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={line.quantity >= line.product.stock}
                          onClick={() => onUpdateQty(line.product.id, line.quantity + 1)}
                          className="h-8 w-8 rounded-lg border border-zinc-700 bg-zinc-900 text-sm font-bold disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Payment Method */}
                <div>
                  <p className="mb-2 text-xs uppercase tracking-wider text-zinc-400">
                    Payment Method
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["CASH", "CARD"] as PaymentMethod[]).map((method) => {
                      const active = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPaymentMethod(method)}
                          className={`rounded-xl border py-2.5 text-xs font-semibold tracking-wide ${
                            active
                              ? "border-amber-400 bg-amber-400/15 text-amber-300"
                              : "border-zinc-800 bg-[#0b090f] text-zinc-400"
                          }`}
                        >
                          {method === "MPESA" ? "M-Pesa" : method === "CASH" ? "Cash" : "Card"}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Totals */}
                <div className="space-y-1.5 rounded-2xl border border-zinc-800 bg-[#0b090f] p-4 text-sm">
                  <div className="flex justify-between text-zinc-400">
                    <span>Subtotal</span>
                    <span>{formatKesFromCents(totals.subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-zinc-400">
                    <span>VAT (16%)</span>
                    <span>{formatKesFromCents(totals.taxCents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-800 pt-2 text-base font-bold text-amber-300">
                    <span>Total Due</span>
                    <span>{formatKesFromCents(totals.totalCents)}</span>
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="rounded-xl border border-zinc-700 px-4 py-3 text-sm text-zinc-300"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={submitting || cart.length === 0}
                    onClick={handleSettleOrder}
                    className="flex-1 rounded-xl bg-amber-400 py-3 text-sm font-bold text-black disabled:opacity-50"
                  >
                    {submitting
                      ? "Settling..."
                      : `Settle ${formatKesFromCents(totals.totalCents)}`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
