"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Lock, Mail, ArrowRight, CheckCircle2 } from "lucide-react";
import { ScrollTopographicScene } from "@/components/marketing/ScrollTopographicScene";
import { CapabilitiesStory } from "@/components/marketing/CapabilitiesStory";
import { Footer } from "@/components/layout/Footer";
import { Input } from "@/components/ui/Input";
import { HeroScene } from "@/components/three/HeroScene";
import { PageIntro } from "@/components/animations/PageIntro";
import { Navbar } from "@/components/layout/Navbar";
import { ApiClientError, apiFetch } from "@/lib/api-client";

export default function AppEntryPage() {
  const router = useRouter();
  const [email, setEmail] = useState("hunterdata7@gmail.com");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [signedInUser, setSignedInUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setSignedInUser({ name: data.user.name, role: data.user.role });
        }
      })
      .catch(() => undefined);
  }, []);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; message: string; devOtp?: string }>(
        "/api/auth/request-otp",
        {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), purpose: "login" }),
        }
      );
      setDevOtpHint(res.devOtp ?? null);
      setInfo(res.message);
      setStep("otp");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          email: email.trim(),
          otp: otp.trim(),
          purpose: "login",
        }),
      });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  const stagger = {
    animate: { transition: { staggerChildren: 0.1 } },
  };

  const item = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } },
  };

  return (
    <PageIntro>
      <main className="w-full relative flex flex-col bg-[#052424] font-primary">
        <Navbar />
        {/* Hero Section */}
        <section className="relative flex w-full min-h-screen overflow-hidden pt-16 lg:pt-0">
          <div className="absolute inset-0 z-0 pointer-events-none">
            <HeroScene />
          </div>
          <div className="absolute inset-0 bg-gradient-to-r from-[#052424] via-[#052424]/80 to-transparent z-10 w-full lg:w-3/5 pointer-events-none" />

          <div className="relative z-20 flex w-full min-h-screen">
            {/* Left Side - Typography & Branding */}
            <div className="hidden lg:flex flex-col justify-between w-[55%] p-16 pl-24 text-white">
              <motion.div
                initial={{ opacity: 0, x: -40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="inline-flex items-center gap-3 px-4 py-2 border border-[#ABFF02]/30 rounded-full bg-[#ABFF02]/5 backdrop-blur-md mb-8 mt-12">
                  <span className="w-2 h-2 rounded-full bg-[#ABFF02] animate-pulse" />
                  <span className="text-[#ABFF02] text-xs font-mono tracking-widest uppercase">
                    System Online
                  </span>
                </div>

                <h1 className="text-[clamp(3.5rem,5vw,6rem)] font-primary tracking-tighter leading-[0.9] font-medium text-white mb-6">
                  National<br />
                  Land Acquisition<br />
                  Management
                </h1>

                <p className="text-[clamp(1rem,1.1vw,1.15rem)] text-white/60 max-w-xl font-secondary leading-relaxed">
                  Digitizing India&apos;s infrastructure development lifecycle. Real-time GIS tracking, AI-powered discrepancy detection, and transparent workflow automation.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5, duration: 1 }}
                className="flex items-center gap-12 border-t border-white/10 pt-8 mb-8 w-fit"
              >
                <div>
                  <div className="text-[#ABFF02] font-mono text-3xl mb-1">01</div>
                  <div className="text-[10px] text-white/40 font-mono tracking-widest uppercase">
                    Problem ID
                  </div>
                  <div className="text-white/80 font-mono text-sm mt-1">SIH26016</div>
                </div>
                <div>
                  <div className="text-[#ABFF02] font-mono text-3xl mb-1">9</div>
                  <div className="text-[10px] text-white/40 font-mono tracking-widest uppercase">
                    Lifecycle Stages
                  </div>
                  <div className="text-white/80 font-mono text-sm mt-1">End-to-End</div>
                </div>
                <div>
                  <div className="text-[#ABFF02] font-mono text-3xl mb-1">AI</div>
                  <div className="text-[10px] text-white/40 font-mono tracking-widest uppercase">
                    Agentic Review
                  </div>
                  <div className="text-white/80 font-mono text-sm mt-1">Active</div>
                </div>
              </motion.div>
            </div>

            {/* Right Side - Real Email OTP Login Panel */}
            <div className="w-full lg:w-[45%] flex flex-col justify-center items-center p-6 lg:p-0">
              <motion.div
                className="w-full max-w-md bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-8 md:p-10 shadow-2xl relative overflow-hidden"
                variants={stagger}
                initial="initial"
                animate="animate"
              >
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#ABFF02] via-[#FB6B3C] to-transparent" />

                {signedInUser ? (
                  <div className="space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ABFF02]/10 border border-[#ABFF02]/30 text-[#ABFF02] text-xs font-mono">
                      <CheckCircle2 className="w-4 h-4" />
                      Authenticated Session Active
                    </div>
                    <div>
                      <h2 className="text-2xl font-medium text-white mb-2 tracking-tight">
                        Welcome back, {signedInUser.name}
                      </h2>
                      <p className="text-white/50 text-sm font-secondary uppercase font-mono">
                        Role: {signedInUser.role.replace(/_/g, " ")}
                      </p>
                    </div>
                    <Link
                      href="/dashboard"
                      className="w-full bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold font-secondary py-3.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 group"
                    >
                      Enter Command Center
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                ) : (
                  <>
                    <motion.div variants={item} className="mb-6">
                      <h2 className="text-3xl font-medium text-white mb-2 tracking-tight">
                        Portal Access
                      </h2>
                      <p className="text-white/50 text-sm font-secondary">
                        {step === "email"
                          ? "Enter your official email to receive a one-time verification code."
                          : `Enter the 6-digit OTP sent to ${email}.`}
                      </p>
                    </motion.div>

                    {error && (
                      <div className="mb-4 p-3 rounded-lg bg-[#FB6B3C]/10 border border-[#FB6B3C]/30 text-xs text-[#FB6B3C]">
                        {error}
                      </div>
                    )}
                    {info && (
                      <div className="mb-4 p-3 rounded-lg bg-[#ABFF02]/10 border border-[#ABFF02]/30 text-xs text-[#ABFF02]">
                        {info}
                        {devOtpHint && (
                          <div className="mt-1 font-mono font-bold text-white">
                            Dev OTP: {devOtpHint}
                          </div>
                        )}
                      </div>
                    )}

                    {step === "email" ? (
                      <form onSubmit={handleRequestOtp} className="space-y-5">
                        <div className="space-y-2">
                          <label className="text-xs font-mono text-white/50 uppercase tracking-wider">
                            Official Email
                          </label>
                          <div className="relative">
                            <Input
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              className="pl-11 w-full bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-[#ABFF02]/50 focus:ring-[#ABFF02]/20"
                              required
                              readOnly={loading}
                            />
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { label: "District", email: "hunterdata7@gmail.com" },
                            { label: "Central", email: "yashyt20201@gmail.com" },
                            { label: "State", email: "yashop2929@gmail.com" },
                            { label: "Implementing", email: "minerop2929@gmail.com" },
                            { label: "Admin", email: "yashjee2003@gmail.com" },
                          ].map((demo) => (
                            <button
                              key={demo.email}
                              type="button"
                              onClick={() => setEmail(demo.email)}
                              className="text-[11px] font-mono px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-white/70 border border-white/10"
                            >
                              {demo.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold font-secondary py-3.5 px-4 rounded-lg transition-all active:scale-[0.98] shadow-[0_0_20px_rgba(171,255,2,0.15)] flex items-center justify-center gap-2 group disabled:opacity-70"
                        >
                          {loading ? "Sending OTP..." : "Send Login OTP"}
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="space-y-5">
                        <div className="space-y-2">
                          <label className="text-xs font-mono text-white/50 uppercase tracking-wider">
                            6-Digit OTP
                          </label>
                          <div className="relative">
                            <Input
                              type="text"
                              inputMode="numeric"
                              placeholder="000000"
                              value={otp}
                              onChange={(e) => setOtp(e.target.value)}
                              className="pl-11 w-full bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-[#ABFF02]/50 focus:ring-[#ABFF02]/20 tracking-[0.25em] font-mono text-center"
                              required
                              maxLength={6}
                              readOnly={loading}
                            />
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setStep("email");
                              setOtp("");
                              setError(null);
                            }}
                            className="font-mono text-white/60 hover:text-white"
                          >
                            Change email
                          </button>
                          <Link href="/login" className="font-mono text-[#ABFF02] hover:underline">
                            Full login page
                          </Link>
                        </div>

                        <button
                          type="submit"
                          disabled={loading || otp.trim().length < 6}
                          className="w-full bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold font-secondary py-3.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 group disabled:opacity-70"
                        >
                          {loading ? "Verifying..." : "Verify & Enter Portal"}
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                      </form>
                    )}

                    <div className="mt-6 pt-5 border-t border-white/10 flex items-center justify-between text-xs text-white/50 font-secondary">
                      <span>New agency official?</span>
                      <Link href="/signup" className="text-[#FB6B3C] hover:underline font-medium">
                        Request Portal Access
                      </Link>
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          </div>
        </section>

        <div id="features">
          <ScrollTopographicScene />
        </div>
        <div id="capabilities">
          <CapabilitiesStory />
        </div>
        <Footer />
      </main>
    </PageIntro>
  );
}
