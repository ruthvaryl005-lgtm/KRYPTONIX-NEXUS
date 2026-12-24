import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
const fail=(error:string,status:number)=>NextResponse.json({error},{status});
export async function GET(){
 const db=await createClient(); const {data:{user}}=await db.auth.getUser(); if(!user)return fail("Unauthorized",401);
 const {data,error}=await db.from("nexus_chat_threads").select("id,title,created_at,updated_at").order("updated_at",{ascending:false}).limit(50);
 if(error)return fail("Failed to load chats",500);
 return NextResponse.json({threads:(data??[]).map(t=>({id:t.id,title:t.title,createdAt:t.created_at,updatedAt:t.updated_at,subtitle:null}))});
}
export async function POST(req:NextRequest){
 if(req.headers.get("origin") && req.headers.get("origin")!==req.nextUrl.origin)return fail("Forbidden",403);
 const db=await createClient(); const {data:{user}}=await db.auth.getUser(); if(!user)return fail("Unauthorized",401);
 const body=await req.json().catch(()=>null); const title=typeof body?.title==="string"?body.title.trim():"";
 if(!title||title.length>200)return fail("Invalid title",400);
 const {data,error}=await db.from("nexus_chat_threads").insert({title}).select("id,title,created_at,updated_at").single();
 if(error)return fail("Failed to create chat",500);
 return NextResponse.json({thread:{id:data.id,title:data.title,createdAt:data.created_at,updatedAt:data.updated_at}},{status:201});
}