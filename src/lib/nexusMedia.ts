import { createClient } from "@/lib/supabase/client";

export async function uploadNexusMedia(file: File | Blob, kind: "video" | "audio") {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!baseUrl || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  const { data: { session } } = await createClient().auth.getSession();
  if (!session?.access_token) throw new Error("Please sign in again to upload media.");
  const mimeType = file.type || (kind === "video" ? "video/mp4" : "audio/webm");
  const ext = mimeType.split("/")[1]?.split(";")[0] || (kind === "video" ? "mp4" : "webm");
  const objectPath = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const res = await fetch(`${baseUrl}/storage/v1/object/nexus-media/${objectPath}`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": mimeType,
      "x-upsert": "false",
    },
    body: file,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Upload failed (${res.status}): ${errText}`);
  }

  return {
    mediaUrl: `${baseUrl}/storage/v1/object/public/nexus-media/${objectPath}`,
    mediaType: mimeType,
  };
}
