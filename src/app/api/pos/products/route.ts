import { requireUser } from "@/lib/auth/require-user";
import { NextResponse } from "next/server";
import { listProducts } from "@/lib/pos-store";

export async function GET() {
  const { response: authError } = await requireUser();
  if (authError) return authError;

  return NextResponse.json({ products: listProducts() });
}
