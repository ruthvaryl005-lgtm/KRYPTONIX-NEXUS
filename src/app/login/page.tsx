'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import IntroVideo from '@/components/IntroVideo';

type AuthMode = 'password' | 'magic_link';

const SPARKLES = [
  { top: '12%', left: '14%', size: '6px', dur: '3.4s', delay: '0.2s' },
  { top: '22%', left: '84%', size: '5px', dur: '4.1s', delay: '1.1s' },
  { top: '48%', left: '8%', size: '4px', dur: '3.8s', delay: '0.7s' },
  { top: '66%', left: '90%', size: '6px', dur: '4.6s', delay: '1.8s' },
  { top: '82%', left: '20%', size: '5px', dur: '3.2s', delay: '0.4s' },
  { top: '88%', left: '76%', size: '4px', dur: '4.3s', delay: '2.2s' },
];

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [oauthProvider, setOauthProvider] = useState<'google' | null>(null);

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
      const normalizedEmail = email.trim();

      if (mode === 'password') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.replace('/chats');
        router.refresh();
      } else {
        const origin = window.location.origin;
        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: normalizedEmail,
          options: {
            emailRedirectTo: `${origin}/auth/callback?next=/chats`,
            shouldCreateUser: false,
          },
        });
        if (otpError) {
          setError(otpError.message);
          return;
        }
        setNotice('If an account exists for this email, check your inbox for the sign-in link.');
      }
    } catch {
      setError('Unable to reach authentication service. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: 'google') {
    setError(null);
    setNotice(null);
    setOauthProvider(provider);
    try {
      const supabase = createClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/chats`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setOauthProvider(null);
      }
    } catch {
      setError('Unable to start Google sign-in. Please try again.');
      setOauthProvider(null);
    }
  }

  const busy = loading || oauthProvider !== null;

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#060608] px-4 py-10 text-zinc-100 flex items-center justify-center">
      <IntroVideo />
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
      <div className="relative w-full max-w-md rounded-2xl p-[1px] kx-gold-shimmer shadow-[0_0_45px_rgba(212,175,55,0.24)]">
        <section className="relative rounded-2xl bg-[#0b0b0e]/95 p-6 sm:p-7 backdrop-blur-xl">
          <div className="mb-6">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-amber-300/90 uppercase">
              Kryptonix Nexus
            </p>
            <h1 className="mt-1.5 text-3xl font-bold tracking-tight kx-gold-text">
              Sign in
            </h1>
            <p className="mt-1.5 text-sm text-zinc-400">
              Access POS, rooms, and AI copilot with your account.
            </p>
          </div>

          {/* Auth mode switcher */}
          <button
            type="button"
            disabled={busy}
            onClick={() => handleOAuth('google')}
            className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-zinc-950/90 px-3.5 py-2.5 text-sm font-medium text-amber-100 transition hover:border-amber-400/70 hover:bg-amber-400/10 disabled:opacity-60"
          >
            <span>{oauthProvider === 'google' ? 'Redirecting...' : 'Continue with Google'}</span>
          </button>
          <div
            role="tablist"
            aria-label="Sign in method"
            className="mb-5 grid grid-cols-2 rounded-xl border border-amber-500/25 bg-zinc-950/90 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'password'}
              onClick={() => {
                setMode('password');
                setError(null);
                setNotice(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition ${
                mode === 'password'
                  ? 'bg-amber-400/15 text-amber-200 border border-amber-400/40 shadow-[0_0_14px_rgba(245,197,66,0.2)]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'magic_link'}
              onClick={() => {
                setMode('magic_link');
                setError(null);
                setNotice(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition ${
                mode === 'magic_link'
                  ? 'bg-amber-400/15 text-amber-200 border border-amber-400/40 shadow-[0_0_14px_rgba(245,197,66,0.2)]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Magic Link
            </button>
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
                className="mt-1.5 w-full rounded-xl border border-amber-500/25 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              />
            </div>

            {mode === 'password' && (
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-amber-100/90">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-amber-500/25 bg-zinc-950/90 px-3.5 py-2.5 pr-16 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-amber-300/90 hover:text-amber-200"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            )}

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
              className="w-full rounded-xl py-2.5 text-sm font-semibold text-[#120e02] kx-gold-shimmer shadow-[0_0_24px_rgba(245,197,66,0.3)] transition hover:brightness-105 disabled:opacity-60"
            >
              {loading
                ? mode === 'password'
                  ? 'Signing in...'
                  : 'Sending link...'
                : mode === 'password'
                  ? 'Sign in'
                  : 'Send magic link'}
            </button>
          </form>
          <p className="mt-3 text-right text-sm"><Link href="/forgot-password" className="text-amber-300 hover:underline">Forgot password?</Link></p>

          <p className="mt-6 text-center text-sm text-zinc-400">
            Don&apos;t have an account?{' '}
            <Link
              href="/signup"
              className="font-semibold text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
            >
              Create one
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
