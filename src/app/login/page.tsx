"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { HeroScene } from '@/components/three/HeroScene';
import { ApiClientError, apiFetch } from '@/lib/api-client';

const DEMO_ACCOUNTS = [
  { label: 'District Authority', email: 'hunterdata7@gmail.com' },
  { label: 'Central Ministry', email: 'yashyt20201@gmail.com' },
  { label: 'State Government', email: 'yashop2929@gmail.com' },
  { label: 'Implementing Agency', email: 'minerop2929@gmail.com' },
  { label: 'Admin', email: 'yashjee2003@gmail.com' },
];

function getSafeNextPath(): string {
  if (typeof window === 'undefined') return '/dashboard';
  const next = new URLSearchParams(window.location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/dashboard';
}

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'form' | 'email-otp' | 'google-otp'>('form');
  const [identifier, setIdentifier] = useState('');
  const [keepLoggedIn, setKeepLoggedIn] = useState(false);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const sendOtp = async (purpose: 'login' | 'google_link') => {
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        message: string;
        devOtp?: string;
      }>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ email: identifier.trim(), purpose }),
      });
      setDevOtpHint(res.devOtp ?? null);
      setInfoMessage(res.message);
      setStep(purpose === 'google_link' ? 'google-otp' : 'email-otp');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleInitialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendOtp('login');
  };

  const handleGoogleLogin = async () => {
    if (!identifier.trim()) {
      setError('Enter your registered email address first to connect with Google OTP.');
      return;
    }
    await sendOtp('google_link');
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({
          email: identifier.trim(),
          otp: otp.trim(),
          purpose: step === 'google-otp' ? 'google_link' : 'login',
          keepLoggedIn,
        }),
      });
      router.push(getSafeNextPath());
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#052424] flex items-center justify-center p-4 sm:p-6 font-primary relative overflow-hidden">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-[#ABFF02]/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-[#FB6B3C]/5 rounded-full blur-[120px]" />
      </div>

      <div className="w-full max-w-[900px] flex flex-col md:flex-row bg-black/40 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden relative z-10 border border-white/10">
        <div className="w-full md:w-[45%] relative p-8 flex flex-col justify-between hidden md:flex overflow-hidden">
          <div className="absolute inset-0 z-0 opacity-80 mix-blend-luminosity scale-110">
            <HeroScene />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#052424] via-[#052424]/80 to-transparent z-0" />

          <div className="relative z-10">
            <Link href="/" className="inline-flex items-center gap-2 text-white hover:opacity-80 transition-opacity">
              <span className="w-7 h-7 rounded-full bg-[#ABFF02] flex items-center justify-center font-bold text-black text-[10px]">NL</span>
              <span className="font-bold tracking-widest text-xs">NLAMS <span className="text-[#FB6B3C]">PORTAL</span></span>
            </Link>
          </div>

          <div className="relative z-10 mt-auto pt-12">
            <h1 className="text-3xl lg:text-4xl font-bold text-white mb-3 leading-tight">
              Return to the <span className="text-[#FB6B3C]">network.</span>
            </h1>
            <p className="text-white/70 text-xs leading-relaxed max-w-sm mb-8">
              Your command center is waiting. Log in to manage your land acquisition projects and workflows.
            </p>

            <p className="text-xs text-white/50">
              Not a member yet? <Link href="/signup" className="text-[#FB6B3C] hover:text-[#ff865e] font-medium transition-colors">Register now</Link>
            </p>
          </div>
        </div>

        <div className="w-full md:w-[55%] p-8 sm:p-10 flex flex-col justify-center bg-black/20">
          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {error}
            </div>
          )}

          {step === 'form' && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500">
              <h2 className="text-2xl font-bold text-white mb-1.5">Log in</h2>
              <p className="text-white/50 text-xs mb-6">Enter your credentials to access your dashboard.</p>

              <div className="mb-5 flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setIdentifier(acct.email);
                      setError(null);
                    }}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-[#ABFF02]/10 border border-white/10 hover:border-[#ABFF02]/30 text-[10px] font-mono text-white/60 hover:text-[#ABFF02] transition-colors"
                  >
                    {acct.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleInitialSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-[10px] text-white/50 uppercase tracking-wider">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="name@gov.in"
                    className="w-full bg-transparent border-b border-white/10 text-white text-sm placeholder:text-white/20 pb-1.5 focus:outline-none focus:border-[#FB6B3C] transition-colors"
                    required
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={keepLoggedIn}
                      onChange={(e) => setKeepLoggedIn(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-white/20 bg-transparent text-[#FB6B3C] focus:ring-[#FB6B3C]/50 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="text-[11px] text-white/70 group-hover:text-white transition-colors">Keep me logged in</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-[#FB6B3C] hover:bg-[#ff865e] disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-lg transition-all active:scale-[0.98] mt-3 flex items-center justify-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send OTP
                </button>

                <div className="relative flex items-center justify-center my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-white/5"></div>
                  </div>
                  <span className="relative z-10 bg-transparent px-3 text-[10px] text-white/40 uppercase backdrop-blur-md">
                    Or sign in with
                  </span>
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleLogin}
                  className="w-full bg-white/5 border border-white/10 hover:bg-white/10 disabled:opacity-60 text-white text-sm font-medium py-2.5 rounded-lg transition-all flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continue with Google
                </button>
              </form>
            </div>
          )}

          {(step === 'email-otp' || step === 'google-otp') && (
            <div className="animate-in fade-in slide-in-from-right-4 duration-500 h-full flex flex-col justify-center">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setError(null);
                  setOtp('');
                }}
                className="inline-flex items-center gap-1.5 text-white/50 hover:text-white transition-colors mb-6 self-start text-xs"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>

              <h2 className="text-2xl font-bold text-white mb-2">Verify it&apos;s you</h2>
              <p className="text-white/50 text-xs mb-4 leading-relaxed">
                {infoMessage ||
                  (step === 'email-otp'
                    ? `We've sent a 6-digit code to your email address (${identifier}).`
                    : `Please verify the OTP sent to your email (${identifier}) to connect your Google account.`)}
              </p>

              {devOtpHint && (
                <div className="mb-5 px-3 py-2 rounded-lg bg-[#ABFF02]/10 border border-[#ABFF02]/30 text-[#ABFF02] text-xs font-mono">
                  Dev Mode (SMTP offline) — Code: <span className="font-bold">{devOtpHint}</span>
                </div>
              )}

              <form onSubmit={handleFinalSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] text-white/50 uppercase tracking-wider">Authentication Code</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="• • • • • •"
                    maxLength={6}
                    className="w-full bg-transparent border-b border-white/10 text-white placeholder:text-white/20 pb-2 focus:outline-none focus:border-[#FB6B3C] transition-colors text-xl tracking-[0.5em] text-center"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || otp.length !== 6}
                  className="w-full bg-[#FB6B3C] hover:bg-[#ff865e] disabled:opacity-60 text-white text-sm font-medium py-3 rounded-lg transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Verify &amp; Log in
                </button>

                <p className="text-center text-xs text-white/50 mt-4">
                  Didn&apos;t receive the code?
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => sendOtp(step === 'google-otp' ? 'google_link' : 'login')}
                    className="text-[#FB6B3C] hover:underline ml-1 disabled:opacity-50"
                  >
                    Resend
                  </button>
                </p>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
