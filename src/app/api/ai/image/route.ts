import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/require-user";
import { isSameOrigin } from "@/lib/same-origin";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  const { response } = await requireUser();
  if (response) return response;
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > 2000)
    return NextResponse.json({ error: "Describe the picture in up to 2,000 characters." }, { status: 400 });

  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token)
    return NextResponse.json({ error: "Pictures are not set up yet. Add the Cloudflare settings in Render." }, { status: 503 });

  // Counted in the database, so restarts do not reset the daily limit.
  const db = await createClient();
  const quota = await db.rpc("nexus_use_image_quota");
  if (quota.error) return NextResponse.json({ error: "Could not check your daily limit." }, { status: 500 });
  if (quota.data < 0) return NextResponse.json({ error: "You have used today's 10 pictures. Try again tomorrow." }, { status: 429 });

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, steps: 4 }),
        signal: AbortSignal.timeout(60000),
        cache: "no-store",
      }
    );
    const data = await res.json().catch(() => null);
    const image = data?.result?.image;
    if (!res.ok || typeof image !== "string") {
      console.error("Image request failed", res.status);
      return NextResponse.json({ error: "Could not make that picture. Try again or reword it." }, { status: 502 });
    }
    return NextResponse.json({ image: `data:image/jpeg;base64,${image}`, left: quota.data });
  } catch {
    return NextResponse.json({ error: "The picture service did not answer." }, { status: 502 });
  }
}
