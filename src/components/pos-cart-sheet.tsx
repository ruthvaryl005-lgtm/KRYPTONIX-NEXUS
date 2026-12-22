"use client";

import { useEffect, useMemo, useState } from "react";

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
  cart,
  onUpdateQty,
  onClearCart,
  onOrderSettled,
  taxRate = 0.16,
}: Props) {
  const [open, setOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("MPESA");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SettledOrder | null>(null);
  const [phone, setPhone] = useState("");
  const [pendingMpesa, setPendingMpesa] = useState<{
    orderId: string;
    checkoutRequestId: string;
    message: string;
  } | null>(null);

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


  useEffect(() => {
    if (!pendingMpesa) return;
    let cancelled = false;
    let ticks = 0;

    const timer = setInterval(async () => {
      ticks += 1;
      try {
        const res = await fetch("/api/pos/orders", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          orders?: Array<SettledOrder & { id: string; status?: string }>;
        };
        const match = data.orders?.find((o) => o.id === pendingMpesa.orderId);
        if (!match || cancelled) return;

        if (match.status === "PAID") {
          clearInterval(timer);
          const settled: SettledOrder = { ...match, paymentMethod: "MPESA" };
          setPendingMpesa(null);
          setReceipt(settled);
          onClearCart();
          onOrderSettled(settled);
        } else if (match.status === "FAILED") {
          clearInterval(timer);
          setPendingMpesa(null);
          setError("M-Pesa payment was cancelled or failed.");
        } else if (ticks >= 20) {
          clearInterval(timer);
          setError("Still waiting for M-Pesa confirmation. You can retry or check Recent Orders.");
        }
      } catch {
        // ignore transient poll errors
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [pendingMpesa, onClearCart, onOrderSettled]);

  async function handleSettleOrder() {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      if (paymentMethod === "MPESA" && !phone.trim()) {
        throw new Error("Enter a Safaricom phone number (07..., 01..., or 254...).");
      }

      const res = await fetch("/api/pos/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod,
          phone: paymentMethod === "MPESA" ? phone.trim() : undefined,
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

      if (paymentMethod === "MPESA") {
        const amountKes = Math.max(1, Math.round((data.order.totalCents ?? 0) / 100));
        const stkRes = await fetch("/api/payments/mpesa/stk-push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderId: data.order.id,
            phone: phone.trim(),
            amountKes,
          }),
        });
        const stkData = await stkRes.json();
        if (!stkRes.ok) {
          throw new Error(stkData?.error || "STK Push failed.");
        }

        setPendingMpesa({
          orderId: data.order.id,
          checkoutRequestId: stkData.checkoutRequestId ?? "",
          message: stkData.customerMessage || "Check your phone to enter your M-Pesa PIN.",
        });
        onOrderSettled({ ...data.order, paymentMethod: "MPESA" });
        return;
      }

      const settled: SettledOrder = {
        ...data.order,
        paymentMethod,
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

                  {paymentMethod === "MPESA" && (
                    <div className="mt-3 space-y-2">
                      <label className="block text-xs uppercase tracking-wider text-zinc-400">
                        M-Pesa Phone Number
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0712345678 or 254712345678"
                        className="w-full rounded-xl border border-zinc-800 bg-[#0b090f] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  )}

                  {pendingMpesa && (
                    <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 text-xs text-amber-200">
                      <p className="font-semibold">Awaiting M-Pesa PIN ({pendingMpesa.orderId})</p>
                      <p className="mt-1 text-amber-100/90">{pendingMpesa.message}</p>
                      {pendingMpesa.checkoutRequestId && (
                        <p className="mt-1 font-mono text-[11px] text-zinc-400">
                          Ref: {pendingMpesa.checkoutRequestId}
                        </p>
                      )}
                    </div>
                  )}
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
                  <div className="grid grid-cols-3 gap-2">
                    {(["MPESA", "CASH", "CARD"] as PaymentMethod[]).map((method) => {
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
