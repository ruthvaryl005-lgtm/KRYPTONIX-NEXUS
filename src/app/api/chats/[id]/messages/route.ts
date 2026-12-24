import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
const fail=(error:string,status:number)=>NextResponse.json({error},{status});
const parseId=(raw:string)=>/^\d+$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Number(raw)>0?Number(raw):null;
const map=(m:{id:number;thread_id:number;role:string;content:string;created_at:string})=>({id:m.id,threadId:m.thread_id,sender:m.role==="user"?"You":"Assistant",role:m.role==="user"?"self":"member",body:m.content,mediaUrl:null,mediaType:null,createdAt:m.created_at,status:"sent" as const});
export async function GET(_req:NextRequest,ctx:{params:Promise<{id:string}>}){
 const id=parseId((await ctx.params).id); if(!id)return fail("Invalid thread id",400);
 const db=await createClient(); const {data:{user}}=await db.auth.getUser(); if(!user)return fail("Unauthorized",401);
 const {data:thread,error:e}=await db.from("nexus_chat_threads").select("id,title").eq("id",id).maybeSingle();
 if(e)return fail("Failed to load thread",500); if(!thread)return fail("Thread not found",404);
 const {data,error}=await db.from("nexus_chat_messages").select("id,thread_id,role,content,created_at").eq("thread_id",id).order("id",{ascending:true}).limit(200);
 if(error)return fail("Failed to load messages",500);
 return NextResponse.json({thread,messages:(data??[]).map(map)});
}
export async function POST(req:NextRequest,ctx:{params:Promise<{id:string}>}){
 if(req.headers.get("origin")&&req.headers.get("origin")!==req.nextUrl.origin)return fail("Forbidden",403);
 const id=parseId((await ctx.params).id); if(!id)return fail("Invalid thread id",400);
 const db=await createClient(); const {data:{user}}=await db.auth.getUser(); if(!user)return fail("Unauthorized",401);
 const p=await req.json().catch(()=>null);
 if(p?.role==="member"||p?.role==="assistant"||p?.mediaUrl||p?.media_url)return fail("Only text user messages are supported",400);
 const text=typeof p?.body==="string"?p.body.trim():typeof p?.content==="string"?p.content.trim():"";
 if(!text||text.length>8000)return fail("Invalid message",400);
 const {data:thread,error:e}=await db.from("nexus_chat_threads").select("id").eq("id",id).maybeSingle();
 if(e)return fail("Failed to load thread",500); if(!thread)return fail("Thread not found",404);
 const {data,error}=await db.from("nexus_chat_messages").insert({thread_id:id,role:"user",content:text}).select("id,thread_id,role,content,created_at").single();
 if(error)return fail("Failed to save message",500);
 return NextResponse.json({message:map(data)},{status:201});
}