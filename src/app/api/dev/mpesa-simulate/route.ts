import { NextResponse } from "next/server";
import {
  listOrders,
  markOrderFailedByCheckoutId,
  markOrderPaidByCheckoutId,
  setOrderCheckoutRequest,
} from "@/lib/pos-store";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const body = (await request.json()) as {
      orderId?: string;
      outcome?: "PAID" | "FAILED";
    };

    if (!body.orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    const order = listOrders().find((o) => o.id === body.orderId);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const checkoutId = order.checkoutRequestId ?? `ws_CO_SIM_${order.id}`;
    setOrderCheckoutRequest(order.id, checkoutId);

    const updated =
      body.outcome === "FAILED"
        ? markOrderFailedByCheckoutId(checkoutId)
        : markOrderPaidByCheckoutId(checkoutId);

    return NextResponse.json({ order: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Simulation failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
