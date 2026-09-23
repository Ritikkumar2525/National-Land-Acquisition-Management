// @ts-nocheck
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Eye, EyeOff, Lock, Mail, ArrowRight } from "lucide-react";
import { ScrollTopographicScene } from "@/components/marketing/ScrollTopographicScene";
import { CapabilitiesStory } from "@/components/marketing/CapabilitiesStory";
import { Footer } from "@/components/layout/Footer";


import { Input } from "@/components/ui/Input";
import { HeroScene } from "@/components/three/HeroScene";

import { PageIntro } from "@/components/animations/PageIntro";

import { Navbar } from "@/components/layout/Navbar";

export default function AppEntryPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@nlams.gov.in");
  const [password, setPassword] = useState("sih2026-demo");
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    // Simulate auth delay for smooth transition
    setTimeout(() => {
      router.push("/dashboard");
    }, 1200);
  };

  const stagger = {
    animate: { transition: { staggerChildren: 0.1 } },
  };

  const item = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
  };

  return (
    <PageIntro>
      <main className="w-full relative flex flex-col bg-[#052424] font-primary">
      <Navbar />
      {/* Original Hero Section */}
      <section className="relative flex w-full h-screen overflow-hidden">
        {/* 3D Background */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <HeroScene />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#052424] via-[#052424]/80 to-transparent z-10 w-full lg:w-3/5 pointer-events-none" />



      {/* Main Interface */}
      <div className="relative z-20 flex w-full h-screen">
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
              Digitizing India's infrastructure development lifecycle. Real-time GIS tracking, AI-powered discrepancy detection, and transparent workflow automation.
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

        {/* Right Side - Login Panel */}
        <div className="w-full lg:w-[45%] flex flex-col justify-center items-center p-8 lg:p-0">
          <motion.div
            className="w-full max-w-md bg-black/40 backdrop-blur-2xl border border-white/10 rounded-2xl p-10 shadow-2xl relative overflow-hidden"
            variants={stagger}
            initial="initial"
            animate="animate"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#ABFF02] via-[#FB6B3C] to-transparent" />
            
            <motion.div variants={item} className="mb-8">
              <h2 className="text-3xl font-medium text-white mb-2 tracking-tight">Portal Access</h2>
              <p className="text-white/50 text-sm font-secondary">Enter your credentials to access the secure dashboard.</p>
            </motion.div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <motion.div variants={item}>
                <div className="space-y-2">
                  <label className="text-xs font-mono text-white/50 uppercase tracking-wider">Official Email</label>
                  <div className="relative">
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="pl-11 w-full bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-[#ABFF02]/50 focus:ring-[#ABFF02]/20"
                      required
                      readOnly={isLoggingIn}
                    />
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                  </div>
                </div>
              </motion.div>

              {loginMethod === 'password' ? (
                <motion.div variants={item}>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-mono text-white/50 uppercase tracking-wider">Password</label>
                    </div>
                    <div className="relative">
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="pl-11 w-full bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-[#ABFF02]/50 focus:ring-[#ABFF02]/20"
                        required
                        readOnly={isLoggingIn}
                      />
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div variants={item}>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-mono text-white/50 uppercase tracking-wider">One-Time Password (OTP)</label>
                    </div>
                    <div className="relative">
                      <Input
                        type="text"
                        placeholder="Enter 6-digit OTP"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        className="pl-11 w-full bg-white/5 border-white/10 text-white placeholder:text-white/30 focus:border-[#ABFF02]/50 focus:ring-[#ABFF02]/20 tracking-[0.25em] font-mono text-center"
                        required
                        maxLength={6}
                        readOnly={isLoggingIn}
                      />
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    </div>
                  </div>
                </motion.div>
              )}

              <motion.div variants={item} className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setLoginMethod(prev => prev === 'password' ? 'otp' : 'password')}
                  className="text-xs font-mono text-[#ABFF02] hover:text-[#bbf041] hover:underline"
                >
                  {loginMethod === 'password' ? 'Login with OTP instead' : 'Login with Password instead'}
                </button>
              </motion.div>

              <motion.div variants={item}>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold font-secondary py-3.5 px-4 rounded-lg transition-all active:scale-[0.98] shadow-[0_0_20px_rgba(171,255,2,0.15)] hover:shadow-[0_0_30px_rgba(171,255,2,0.3)] mt-2 flex items-center justify-center gap-2 group disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? (
                    <>
                      <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      Authenticating...
                    </>
                  ) : (
                    <>
                      Secure Login
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </motion.div>
            </form>
          </motion.div>
        </div>
      </div>
      </section>
      
      <ScrollTopographicScene />
      <CapabilitiesStory />
      <Footer />
    </main>
    </PageIntro>
  );
}
