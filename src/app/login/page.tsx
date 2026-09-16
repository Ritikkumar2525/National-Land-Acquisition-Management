'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push('/dashboard');
  };

  const stagger = {
    animate: { transition: { staggerChildren: 0.1 } }
  };

  const item = {
    initial: { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0, transition: { duration: 0.4 } }
  };

  return (
    <div className="flex min-h-screen bg-surface w-full font-primary">
      {/* Left Panel */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-primary p-12 relative overflow-hidden text-text-inverse">
        <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary-light opacity-90" />
        
        {/* Decorative markers */}
        <div className="absolute top-12 left-12 text-accent/50 text-2xl font-mono">+</div>
        <div className="absolute bottom-12 right-12 text-accent/50 text-2xl font-mono">+</div>
        <div className="absolute top-12 right-12 text-accent/50 text-2xl font-mono">+</div>
        <div className="absolute bottom-12 left-12 text-accent/50 text-2xl font-mono">+</div>

        <div className="relative z-10 flex flex-col mt-20">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-[clamp(3rem,6vw,7rem)] font-mono font-bold leading-none tracking-tighter text-accent"
          >
            NLAMS
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-[clamp(1.5rem,2vw,2.5rem)] mt-4 font-light text-surface-alt/90 max-w-xl leading-tight"
          >
            Real-Time National Land Acquisition & Management System
          </motion.p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-8 pb-8 border-t border-surface/20 pt-8 mt-20">
          <div>
            <div className="text-3xl font-mono font-bold text-accent-bright mb-1">4</div>
            <div className="text-sm uppercase tracking-widest text-surface/70">Pillars</div>
          </div>
          <div>
            <div className="text-3xl font-mono font-bold text-accent-bright mb-1">9</div>
            <div className="text-sm uppercase tracking-widest text-surface/70">Stages</div>
          </div>
          <div>
            <div className="text-3xl font-mono font-bold text-accent-bright mb-1">1</div>
            <div className="text-sm uppercase tracking-widest text-surface/70">Platform</div>
          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center items-center p-8 sm:p-12 lg:p-24 bg-surface text-text">
        <motion.div 
          className="w-full max-w-md"
          variants={stagger}
          initial="initial"
          animate="animate"
        >
          <motion.div variants={item} className="mb-10 text-center lg:text-left">
            <h2 className="text-4xl font-bold mb-2">Sign In</h2>
            <p className="text-text/70">Access your dashboard</p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <motion.div variants={item}>
              <div className="relative">
                <Input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-11 w-full"
                  required
                />
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text/40" />
              </div>
            </motion.div>

            <motion.div variants={item}>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-11 pr-11 w-full"
                  required
                />
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text/40" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-text/40 hover:text-text transition-colors"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </motion.div>

            <motion.div variants={item} className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer group">
                <div className="w-4 h-4 border border-text/30 rounded flex items-center justify-center group-hover:border-primary transition-colors">
                  <input type="checkbox" className="sr-only" />
                  <div className="w-2 h-2 bg-primary rounded-sm opacity-0 checked:opacity-100 transition-opacity" />
                </div>
                <span className="text-text/80 select-none">Remember me</span>
              </label>
              <a href="#" className="text-primary hover:text-primary-light font-medium transition-colors">
                Forgot Password?
              </a>
            </motion.div>

            <motion.div variants={item}>
              <button
                type="submit"
                className="w-full bg-primary hover:bg-primary-light text-text-inverse font-medium py-3.5 px-4 rounded-lg transition-all active:scale-[0.98] shadow-sm hover:shadow-md mt-4"
              >
                Sign In
              </button>
            </motion.div>
          </form>

          <motion.div variants={item} className="mt-16 pt-8 border-t border-text/10 text-center">
            <p className="text-xs uppercase tracking-widest text-text/40">
              Smart India Hackathon · SIH26016
            </p>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
