'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

const SPARKLES = [
  { top: '10%', left: '16%', size: '6px', dur: '3.5s', delay: '0.2s' },
  { top: '20%', left: '86%', size: '5px', dur: '4.2s', delay: '1.0s' },
  { top: '46%', left: '7%', size: '4px', dur: '3.9s', delay: '0.6s' },
  { top: '68%', left: '91%', size: '6px', dur: '4.5s', delay: '1.7s' },
  { top: '84%', left: '19%', size: '5px', dur: '3.3s', delay: '0.5s' },
  { top: '89%', left: '78%', size: '4px', dur: '4.1s', delay: '2.1s' },
];

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('error')) setError('This sign-in link is invalid or expired. Please request a new one.');
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=/chats`,
        },
      });

      if (signUpError) {
        const code = 'code' in signUpError ? signUpError.code : undefined;
        if (signUpError.status === 429 || code === 'over_email_send_rate_limit' || signUpError.message.toLowerCase().includes('email rate limit')) {
          setError('Too many confirmation emails were requested. Please wait before trying again. If you already registered, check your inbox or sign in.');
        } else {
          setError(signUpError.message);
        }
        return;
      }

      if (data.user && !data.session && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('Unable to create this account. If you already registered, sign in instead.');
        return;
      }
      if (data.session) {
        router.replace('/chats');
        router.refresh();
      } else {
        setNotice('Account created. Check your email to confirm and finish signing in.');
      }
    } catch {
      setError('Unable to reach authentication service. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: 'google' | 'apple') {
    setError(null);
    setNotice(null);
    setOauthProvider(provider);

    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${origin}/auth/callback?next=/chats`,
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setOauthProvider(null);
      }
    } catch {
      setError('Unable to start social sign-in. Please try again.');
      setOauthProvider(null);
    }
  }

  const busy = loading || oauthProvider !== null;

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060608] px-4 py-10 text-zinc-100">
      {/* Ambient obsidian + gold aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(212, 175, 55, 0.22), rgba(15, 13, 8, 0.1) 42%, transparent 72%)',
        }}
      />

      {/* Twinkling gold sparkles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SPARKLES.map((s, idx) => (
          <span
            key={idx}
            className="kx-sparkle"
            style={{
              top: s.top,
              left: s.left,
              width: s.size,
              height: s.size,
              ['--dur' as string]: s.dur,
              ['--delay' as string]: s.delay,
            }}
          />
        ))}
      </div>

      {/* Shimmering gold outer frame */}
      <div className="kx-gold-shimmer relative w-full max-w-md rounded-2xl p-[1px] shadow-[0_0_45px_rgba(212,175,55,0.24)]">
        <section className="relative rounded-2xl bg-[#0b0b0e]/95 p-6 backdrop-blur-xl sm:p-7">
          <div className="mb-6">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-300/90 uppercase">
              Kryptonix Nexus
            </p>
            <h1 className="kx-gold-text mt-1.5 text-3xl font-bold tracking-tight">
              Create account
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Set up your login to access POS, rooms, and AI copilot.
            </p>
          </div>

          {/* OAuth providers */}
          <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleOAuth('google')}
              className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-zinc-950/90 px-3.5 py-2.5 text-sm font-medium text-amber-100 transition hover:border-amber-400/70 hover:bg-amber-400/10 disabled:opacity-60"
            >
              <span>{oauthProvider === 'google' ? 'Redirecting...' : 'Continue with Google'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleOAuth('apple')}
              className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-zinc-950/90 px-3.5 py-2.5 text-sm font-medium text-amber-100 transition hover:border-amber-400/70 hover:bg-amber-400/10 disabled:opacity-60"
            >
              <span>{oauthProvider === 'apple' ? 'Redirecting...' : 'Continue with Apple'}</span>
            </button>
          </div>

          <div className="relative mb-5 flex items-center justify-center">
            <div className="w-full border-t border-amber-500/20" />
            <span className="bg-[#0b0b0e] px-3 text-[11px] tracking-[0.18em] text-zinc-500 uppercase">
              or email
            </span>
            <div className="w-full border-t border-amber-500/20" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-amber-100/90">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-amber-500/25 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-amber-100/90">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="w-full rounded-xl border border-amber-500/25 bg-zinc-950/90 px-3.5 py-2.5 pr-16 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-amber-300/90 hover:text-amber-200"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-xl border border-amber-400/40 bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-200"
              >
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="kx-gold-shimmer w-full rounded-xl py-2.5 text-sm font-semibold text-[#120e02] shadow-[0_0_24px_rgba(245,197,66,0.3)] transition hover:brightness-105 disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-zinc-400">
            Already have an account?{' '}
            <Link
              href="/login"
              className="font-semibold text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
