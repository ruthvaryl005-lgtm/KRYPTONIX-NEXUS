import { isSameOrigin } from "@/lib/same-origin";
import {createClient} from "@/lib/supabase/server";
import {NextRequest,NextResponse as R} from "next/server";
export async function GET(req:NextRequest){const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return R.json({error:"Unauthorized"},{status:401});const store=req.nextUrl.searchParams.get("storeId");if(!store)return R.json({error:"storeId required"},{status:400});const {data,error}=await db.from("nexus_pos_products").select("id,sku,name,price_cents,stock,active").eq("store_id",store).eq("active",true).limit(200);return R.json(error?{error:"Failed to load products"}:{products:data},{status:error?400:200});}
export async function POST(req:NextRequest){if(!isSameOrigin(req))return R.json({error:"Forbidden"},{status:403});const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return R.json({error:"Unauthorized"},{status:401});const b=await req.json().catch(()=>null);if(!b)return R.json({error:"Invalid body"},{status:400});const {data,error}=await db.rpc("nexus_create_product",{p_store:b.storeId,p_sku:b.sku,p_name:b.name,p_price:b.priceCents,p_stock:b.stock});return R.json(error?{error:"Invalid product or unauthorized"}:{product:data},{status:error?400:201});}

async function signedIn(req: NextRequest) {
  if (!isSameOrigin(req)) return { fail: R.json({ error: "Forbidden" }, { status: 403 }) };
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { fail: R.json({ error: "Unauthorized" }, { status: 401 }) };
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string") return { fail: R.json({ error: "Product id required" }, { status: 400 }) };
  return { db, body };
}

export async function PATCH(req: NextRequest) {
  const { db, body, fail } = await signedIn(req);
  if (fail) return fail;
  const { error } = await db.rpc("nexus_update_product", {
    p_id: body.id, p_sku: body.sku, p_name: body.name, p_price: body.priceCents, p_stock: body.stock,
  });
  if (error) return R.json({ error: "Could not save. Check the values and that the SKU is not already used." }, { status: 400 });
  return R.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { db, body, fail } = await signedIn(req);
  if (fail) return fail;
  const { error } = await db.rpc("nexus_delete_product", { p_id: body.id });
  if (error) return R.json({ error: "Could not delete that product." }, { status: 400 });
  return R.json({ ok: true });
}
