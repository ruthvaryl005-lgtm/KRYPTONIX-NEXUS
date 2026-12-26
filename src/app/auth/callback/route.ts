import { publicOrigin } from '@/lib/public-origin';
import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = publicOrigin(request);
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const rawNext = url.searchParams.get('next') || '/chats';
  const next = ['/chats', '/reset-password'].includes(rawNext) ? rawNext : '/chats';
  try {
    const supabase = await createClient();
    if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(type === 'recovery' ? '/reset-password' : next, origin));
  } else if (tokenHash && type && ['email','signup','magiclink','recovery','invite','email_change'].includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(new URL(type === 'recovery' ? '/reset-password' : next, origin));
  }
  } catch {
    // Invalid configuration or an unavailable auth service should return a safe login error.
  }
  return NextResponse.redirect(new URL('/login?error=auth_callback_failed', origin));
}
