'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
export default function ForgotPassword() {
 const [email,setEmail]=useState(''); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);setMessage('');try{const {error}=await createClient().auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+'/auth/callback?next=/reset-password'});if(error)throw error;setMessage('If an account exists, check your email for the reset link.');}catch{setMessage('Unable to send reset email. Please try again.');}finally{setBusy(false);}}
 return <main className="min-h-screen bg-[#060608] text-amber-100 flex items-center justify-center px-4"><form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-2xl border border-amber-500/30 bg-zinc-950 p-7"><h1 className="text-2xl font-bold">Reset password</h1><label htmlFor="email">Email</label><input className="w-full rounded-xl border border-amber-500/30 bg-zinc-950 px-4 py-3 text-white" id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><button className="w-full rounded-xl bg-amber-400 px-4 py-3 font-semibold text-black disabled:opacity-50" disabled={busy}>{busy?'Sending…':'Send reset link'}</button><p role="status">{message}</p><Link href="/login" className="text-amber-300">Back to sign in</Link></form></main>;
}