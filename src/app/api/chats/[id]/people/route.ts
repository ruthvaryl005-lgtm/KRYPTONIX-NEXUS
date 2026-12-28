import { isSameOrigin } from "@/lib/same-origin";
import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

type Context = { params: Promise<{ id: string }> };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function open(ctx: Context) {
  const id = Number((await ctx.params).id);
  if (!Number.isSafeInteger(id) || id <= 0) return { error: fail("Invalid id", 400) };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: fail("Unauthorized", 401) };
  return { id, db };
}

export async function GET(_req: NextRequest, ctx: Context) {
  const { id, db, error } = await open(ctx);
  if (error) return error;
  const result = await db.rpc("nexus_thread_people", { p_thread: id });
  if (result.error) return fail("Could not load people", 500);
  return NextResponse.json({ people: result.data });
}

export async function POST(req: NextRequest, ctx: Context) {
  if (!isSameOrigin(req)) return fail("Forbidden", 403);
  const { id, db, error } = await open(ctx);
  if (error) return error;
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!email || email.length > 254) return fail("Enter an email address", 400);
  const result = await db.rpc("nexus_add_member", { p_thread: id, p_email: email });
  if (result.error) return fail("Only the room owner can add people", 403);
  if (!result.data) return fail("No other confirmed account uses that email", 404);
  return NextResponse.json({ ok: true }, { status: 201 });
}
