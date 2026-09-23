"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Logo } from '@/components/ui/Logo';

// Premium extreme ease-in-out curve for heavy, luxurious feeling
const LUXURY_EASING = [0.83, 0, 0.17, 1] as const;

export function PageIntro({ children }: { children: React.ReactNode }) {
  const [phase, setPhase] = useState<'idle' | 'logo' | 'capsule' | 'expand' | 'complete'>('idle');

  useEffect(() => {
    // Check if the user has already visited in this session
    const hasVisited = sessionStorage.getItem('hasVisitedNLAMS');
    // Respect accessibility settings
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (hasVisited || reducedMotion) {
      setPhase('complete');
    } else {
      sessionStorage.setItem('hasVisitedNLAMS', 'true');
      
      // 0.0s: Logo fades and scales in, stays on screen
      setPhase('logo');
      
      // 4.0s: Intro completely disappears after a cinematic hold on the logo
      setTimeout(() => setPhase('complete'), 4000);
    }
  }, []);

  // We render the children always to prevent hydration mismatches, 
  // but we control their visibility through Framer Motion
  return (
    <>
      <AnimatePresence>
        {phase !== 'complete' && (
          <motion.div 
            className="fixed inset-0 z-[100] flex items-center justify-center bg-[#052424] overflow-hidden"
            exit={{ opacity: 0 }}
            transition={{ duration: 3.0, ease: LUXURY_EASING }}
          >
            {/* Subtle technical background lines representing the spatial mapping theme */}
            <div className="absolute inset-6 border border-white/5 rounded-3xl pointer-events-none" />
            <div className="absolute inset-12 border border-white/5 rounded-[2rem] pointer-events-none opacity-50" />
            <div className="absolute top-1/2 left-0 w-full h-[1px] bg-white/5 pointer-events-none" />
            <div className="absolute left-1/2 top-0 w-[1px] h-full bg-white/5 pointer-events-none" />
            
            {/* Logo Intro */}
            <AnimatePresence>
              {(phase === 'idle' || phase === 'logo') && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.05 }}
                  transition={{ duration: 2.5, ease: LUXURY_EASING }}
                  className="absolute z-20 flex items-center justify-center"
                >
                  <Logo />
                </motion.div>
              )}
            </AnimatePresence>


          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Website Content */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{
          opacity: phase === 'complete' ? 1 : 0,
          y: phase === 'complete' ? 0 : 20
        }}
        transition={{ duration: 2.5, ease: LUXURY_EASING, delay: 0.1 }}
        className="w-full h-full"
      >
        {children}
      </motion.div>
    </>
  );
}
