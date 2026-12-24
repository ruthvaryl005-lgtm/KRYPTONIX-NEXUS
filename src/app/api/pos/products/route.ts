import { requireUser } from "@/lib/auth/require-user";
import { NextResponse } from "next/server";
import { listProducts } from "@/lib/pos-store";

export async function GET() {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Temporarily unavailable pending tenant isolation.' }, { status: 503 });
  const { response: authError } = await requireUser();
  if (authError) return authError;

  return NextResponse.json({ products: listProducts() });
}
