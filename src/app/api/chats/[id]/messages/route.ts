import { isSameOrigin } from "@/lib/same-origin";
import {createClient} from "@/lib/supabase/server";
import {createClient as adminClient} from "@supabase/supabase-js";
import {NextRequest,NextResponse as R} from "next/server";
const bucket="nexus-chat-media";
const MAX_BYTES=50*1024*1024;
const ALLOWED=["image/jpeg","image/png","image/webp","application/pdf","audio/webm","audio/ogg","audio/mp4","video/webm","video/mp4","video/quicktime"];
function matches(mime:string,bytes:Uint8Array){
  const ascii=(x:number,y:number)=>new TextDecoder().decode(bytes.slice(x,y));
  const starts=(sig:number[])=>sig.every((n,i)=>bytes[i]===n);
  return mime==="image/jpeg"?starts([255,216,255]):mime==="image/png"?starts([137,80,78,71,13,10,26,10]):mime==="image/webp"?ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP":mime==="application/pdf"?ascii(0,5)==="%PDF-":mime.endsWith("/webm")?starts([26,69,223,163]):mime==="audio/ogg"?ascii(0,4)==="OggS":ascii(4,8)==="ftyp";
}
const fail=(error:string,status:number)=>R.json({error},{status});
const idOf=(s:string)=>/^\d+$/.test(s)&&Number.isSafeInteger(+s)&&+s>0?+s:0;
const fields="id,thread_id,sender_id,role,content,created_at,media_path,media_type";
type Person={user_id:string;email:string};async function map(db:Awaited<ReturnType<typeof createClient>>,userId:string,people:Person[],m:{sender_id:string|null;id:number;thread_id:number;role:string;content:string;created_at:string;media_path:string|null;media_type:string|null}){const signed=m.media_path?await db.storage.from(bucket).createSignedUrl(m.media_path,300):null;return {id:m.id,threadId:m.thread_id,sender:m.role!=="user"?"Assistant":m.sender_id===userId?"You":people.find(p=>p.user_id===m.sender_id)?.email.split("@")[0]??"Member",role:m.role!=="user"?"member":m.sender_id===userId?"self":"person",body:m.content,mediaUrl:signed?.data?.signedUrl??null,mediaType:m.media_type,createdAt:m.created_at,status:"sent"};}
export async function GET(_req:NextRequest,ctx:{params:Promise<{id:string}>}){const id=idOf((await ctx.params).id);if(!id)return fail("Invalid id",400);const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return fail("Unauthorized",401);const {data:thread}=await db.from("nexus_chat_threads").select("id,title").eq("id",id).maybeSingle();if(!thread)return fail("Not found",404);const {data,error}=await db.from("nexus_chat_messages").select(fields).eq("thread_id",id).order("id").limit(200);if(error)return fail("Load failed",500);const {data:people}=await db.rpc("nexus_thread_people",{p_thread:id});return R.json({thread,messages:await Promise.all((data??[]).map(m=>map(db,user.id,(people??[]) as Person[],m)))});}
export async function POST(req:NextRequest,ctx:{params:Promise<{id:string}>}){if(!isSameOrigin(req))return fail("Forbidden",403);const id=idOf((await ctx.params).id);if(!id)return fail("Invalid id",400);const db=await createClient();const {data:{user}}=await db.auth.getUser();if(!user)return fail("Unauthorized",401);const {data:thread}=await db.from("nexus_chat_threads").select("id").eq("id",id).maybeSingle();if(!thread)return fail("Not found",404);
let text="",path:string|null=null,type:string|null=null;
// Files are uploaded from the browser straight to Storage; only their path arrives here.
const b=await req.json().catch(()=>null);
if(b?.role==="assistant"||b?.role==="member"||b?.mediaUrl||b?.media_path)return fail("Invalid message",400);
text=typeof b?.body==="string"?b.body.trim():typeof b?.content==="string"?b.content.trim():"";
if(b?.mediaPath!==undefined){
  const p=b.mediaPath;
  if(typeof p!=="string"||!p.startsWith(user.id+"/")||!/^[0-9a-f-]{36}$/.test(p.slice(user.id.length+1)))return fail("Invalid file",400);
  const signed=await db.storage.from(bucket).createSignedUrl(p,60);
  if(!signed.data)return fail("Upload not found",400);
  // Read only the first bytes to confirm the real file type and size.
  const head=await fetch(signed.data.signedUrl,{headers:{Range:"bytes=0-15"},cache:"no-store"});
  const mime=(head.headers.get("content-type")??"").split(";")[0];
  const size=Number(head.headers.get("content-range")?.split("/")[1]??head.headers.get("content-length")??0);
  if(!head.ok||!ALLOWED.includes(mime)||!size||size>MAX_BYTES){await head.body?.cancel();return fail("Invalid file",400);}
  const bytes=new Uint8Array(await head.arrayBuffer()).slice(0,16);
  if(!matches(mime,bytes))return fail("Invalid file signature",400);
  path=p;type=mime;
}
if((!text&&!path)||text.length>8000){if(path)await db.storage.from(bucket).remove([path]);return fail("Invalid message",400);}const {data,error}=await db.from("nexus_chat_messages").insert({thread_id:id,role:"user",content:text||"Attachment",media_path:path,media_type:type}).select(fields).single();if(error){if(path)await db.storage.from(bucket).remove([path]);return fail("Save failed",500);}
const api=process.env.GEMINI_API_KEY;const secret=process.env.SUPABASE_SERVICE_ROLE_KEY;const url=process.env.NEXT_PUBLIC_SUPABASE_URL;let assistant=null;
// The AI stays out of rooms shared between people.
const {data:people}=await db.rpc("nexus_thread_people",{p_thread:id});const shared=(people?.length??0)>1;
if(api&&secret&&url&&!shared){try{const {count}=await db.from("nexus_chat_messages").select("id",{count:"exact",head:true}).eq("role","user").gte("created_at",new Date(Date.now()-60000).toISOString());if(count===null||count>10)throw new Error("Rate limit");const resp=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":api},body:JSON.stringify({contents:[{role:"user",parts:[{text:text||"An attachment was uploaded. Do not claim to have inspected it unless its content is available."}]}],generationConfig:{maxOutputTokens:1024}}),signal:AbortSignal.timeout(20000)});if(resp.ok){const result=await resp.json();const answer=result?.candidates?.[0]?.content?.parts?.map((x:{text?:string})=>x.text??"").join("").trim().slice(0,8000);if(answer){const admin=adminClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});const {data:a,error:e}=await admin.from("nexus_chat_messages").insert({thread_id:id,role:"assistant",content:answer}).select(fields).single();if(!e)assistant=await map(db,user.id,[],a);}}}catch{/* User message remains saved; AI can be retried separately. */}}
return R.json({message:await map(db,user.id,[],data),assistant,assistantPending:!shared&&!assistant},{status:201});}