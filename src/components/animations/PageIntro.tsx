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
      
      // 3.5s: Horizontal capsule reveal starts creeping extremely slowly
      setTimeout(() => setPhase('capsule'), 3500);
      
      // 6.5s: Image expands vertically and scales into position
      setTimeout(() => setPhase('expand'), 6500);
      
      // 15.0s: Intro completely disappears after a glacial, cinematic hold
      setTimeout(() => setPhase('complete'), 15000);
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

            {/* Horizontal Image Reveal */}
            <motion.div
              className="absolute z-10 overflow-hidden flex items-center justify-center bg-[#031515]"
              initial={{ width: '10vw', height: '80px', borderRadius: '999px', opacity: 0 }}
              animate={{
                width: (phase === 'capsule' || phase === 'expand') ? '92vw' : '10vw',
                height: phase === 'expand' ? '65vh' : '80px',
                borderRadius: phase === 'expand' ? '32px' : '999px',
                opacity: (phase === 'capsule' || phase === 'expand') ? 1 : 0
              }}
              transition={{ 
                duration: phase === 'expand' ? 4.5 : 3.0, 
                ease: LUXURY_EASING,
              }}
            >
              <motion.img
                src="https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=2800"
                alt="NLAMS Cinematic Reveal"
                className="absolute min-w-[100vw] min-h-[100vh] object-cover opacity-60 mix-blend-screen"
                initial={{ scale: 1.08, x: -20 }}
                animate={{
                  scale: phase === 'expand' ? 1 : 1.08,
                  x: phase === 'expand' ? 0 : -20
                }}
                transition={{ duration: 8.5, ease: LUXURY_EASING }}
              />
              <div className="absolute inset-0 bg-[#052424]/30 mix-blend-multiply pointer-events-none" />
            </motion.div>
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
