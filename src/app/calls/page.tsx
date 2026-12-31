"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Contact = { id: number; name: string; phone: string };

export default function CallsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await createClient().from("nexus_contacts").select("id,name,phone").order("name");
    if (error) return setError("Could not load your numbers.");
    setContacts(data);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const number = phone.replace(/[\s()-]/g, "");
    if (!name.trim() || !/^\+?[0-9]{3,20}$/.test(number)) return setError("Enter a name and a valid phone number.");
    const { error } = await createClient().from("nexus_contacts").insert({ name: name.trim(), phone: number });
    if (error) return setError("Could not save that number.");
    setName("");
    setPhone("");
    await load();
  }

  async function remove(c: Contact) {
    if (!window.confirm(`Delete ${c.name}?`)) return;
    const { error } = await createClient().from("nexus_contacts").delete().eq("id", c.id);
    if (error) return setError("Could not delete that number.");
    await load();
  }

  const input = "w-full rounded-xl border border-white/15 bg-[#181124] p-3 text-white";
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <h1 className="text-xl font-bold text-amber-100">NEXUS Calls</h1>
      <p className="text-sm text-slate-300">
        Phone calls use your phone and your airtime. For free-of-airtime calls between users, open a room in{" "}
        <Link href="/chats" className="text-amber-300 underline">Chats</Link>; these use data.
      </p>
      <form onSubmit={add} className="mt-4 space-y-2">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Name" className={input} />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" maxLength={25} placeholder="Phone number" className={input} />
        <button className="rounded-xl bg-amber-400 px-5 py-2 font-bold text-black">Save number</button>
      </form>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      <ul className="mt-4 space-y-2">
        {contacts.map((c) => (
          <li key={c.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#140d1d] p-3 text-sm">
            <span className="min-w-0 flex-1 break-words text-slate-100">{c.name}<br /><span className="text-slate-400">{c.phone}</span></span>
            <a href={`tel:${c.phone}`} className="rounded-lg border border-emerald-400/50 px-3 py-1 text-emerald-200">Call</a>
            <button type="button" onClick={() => remove(c)} className="rounded-lg border border-red-400/50 px-3 py-1 text-red-200">Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
