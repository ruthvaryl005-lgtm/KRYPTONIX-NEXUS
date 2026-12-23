'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type AuthMode = 'password' | 'magic';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const trimmedEmail = email.trim();

      if (mode === 'password') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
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
          email: trimmedEmail,
          options: {
            emailRedirectTo: `${origin}/auth/callback?next=/chats`,
          },
        });
        if (otpError) {
          setError(otpError.message);
          return;
        }
        setNotice('Magic link sent. Check your inbox (and spam folder) to sign in.');
      }
    } catch {
      setError('Could not reach authentication service. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-dvh bg-neutral-950 text-neutral-100 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl border border-neutral-800 bg-neutral-900/90 p-6 shadow-2xl">
        <div className="mb-6">
          <p className="text-xs font-mono uppercase tracking-widest text-neutral-400">
            Kryptonix Nexus
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Access POS, rooms, and AI copilot with your account.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Sign-in method"
          className="mb-5 grid grid-cols-2 rounded-xl bg-neutral-950 p-1 border border-neutral-800"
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
            className={`min-h-[40px] rounded-lg text-sm font-medium transition ${
              mode === 'password'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            Password
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'magic'}
            onClick={() => {
              setMode('magic');
              setError(null);
              setNotice(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition ${
              mode === 'magic'
                ? 'bg-neutral-800 text-white'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            Magic Link
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-neutral-200">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-neutral-700 bg-neutral-950 px-3.5 text-sm text-white placeholder:text-neutral-500 focus:border-neutral-400 focus:outline-none"
            />
          </div>

          {mode === 'password' && (
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-neutral-200">
                Password
              </label>
              <div className="mt-1.5 flex items-stretch rounded-xl border border-neutral-700 bg-neutral-950 focus-within:border-neutral-400">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] bg-transparent px-3.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="px-3 text-xs font-medium text-neutral-400 hover:text-neutral-200"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-950/50 px-3.5 py-2.5 text-sm text-red-200"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3.5 py-2.5 text-sm text-emerald-200"
            >
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-xl bg-white px-4 text-sm font-semibold text-neutral-950 transition hover:bg-neutral-200 disabled:opacity-50"
          >
            {loading
              ? mode === 'password'
                ? 'Signing in…'
                : 'Sending link…'
              : mode === 'password'
                ? 'Sign in'
                : 'Send magic link'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-neutral-400">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="font-medium text-white hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </main>
  );
}
