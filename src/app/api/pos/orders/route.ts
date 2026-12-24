import { requireUser } from "@/lib/auth/require-user";
import { NextResponse } from "next/server";
import {
  createOrder,
  listOrders,
  type OrderItemInput,
  type PaymentMethod,
} from "@/lib/pos-store";

function normalizePaymentMethod(raw?: string): PaymentMethod {
  const v = String(raw ?? "cash").toLowerCase();
  if (v === "card" || v === "mpesa" || v === "cash") return v;
  return "cash";
}

export async function GET() {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Temporarily unavailable pending tenant isolation.' }, { status: 503 });
  const { response: authError } = await requireUser();
  if (authError) return authError;

  return NextResponse.json({ orders: listOrders() });
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Temporarily unavailable pending tenant isolation.' }, { status: 503 });
  const { response: authError } = await requireUser();
  if (authError) return authError;

  try {
    const body = (await request.json()) as {
      items?: OrderItemInput[];
      paymentMethod?: string;
      phone?: string;
    };

    const paymentMethod = normalizePaymentMethod(body.paymentMethod);
    const deferStock = paymentMethod === "mpesa";

    const order = createOrder(body.items ?? [], 0.16, {
      paymentMethod,
      phone: body.phone,
      status: deferStock ? "PENDING" : "PAID",
      deferStock,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create order.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
