import { createClient } from "@/lib/supabase/client";

export const VAULT = "nexus-vault";

// Each user's files sit in a folder named after their id; database rules enforce it.
export async function saveToVault(file: Blob, name: string) {
  const db = createClient();
  const { data } = await db.auth.getUser();
  if (!data.user) throw new Error("Please sign in again.");
  const safe = name.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(-100) || "file";
  const { error } = await db.storage.from(VAULT).upload(`${data.user.id}/${Date.now()}__${safe}`, file);
  if (error)
    throw new Error(/row-level|policy/i.test(error.message) ? "Your Vault is full. Delete some files first." : "Upload failed.");
}
