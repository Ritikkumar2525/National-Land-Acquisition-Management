"use client";

import React from "react";
import { motion } from "framer-motion";
import { Logo } from "@/components/ui/Logo";
import { Mail, ArrowRight } from "lucide-react";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0,
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const }
  },
};

export function Footer() {
  return (
    <footer className="relative bg-[#052424] pt-32 pb-12 overflow-hidden border-t border-white/10">
      {/* Background Geometric Lines */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[150%] border border-white/5 rounded-full" />
        <div className="absolute top-[-10%] right-[-20%] w-[70%] h-[150%] border border-white/5 rounded-[40%]" />
        <div className="absolute top-1/2 left-0 w-full h-[1px] bg-white/5" />
        <div className="absolute left-1/2 top-0 w-[1px] h-full bg-white/5" />
      </div>

      <motion.div 
        className="relative z-10 w-full max-w-[1400px] mx-auto px-6 md:px-12 xl:px-24"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-100px" }}
      >
        {/* Top Badge */}
        <motion.div variants={itemVariants} className="flex justify-center mb-24">
          <div className="inline-flex items-center gap-3 px-4 py-2 border border-white/10 rounded-full bg-white/5 backdrop-blur-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ABFF02]" />
            <span className="text-white/60 text-xs font-mono tracking-widest uppercase">
              Take Control of Your Operations
            </span>
          </div>
        </motion.div>

        {/* Main Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-8 mb-24">
          
          {/* Left Side: Brand & Description */}
          <motion.div variants={itemVariants} className="lg:col-span-4 flex flex-col items-start">
            <div className="mb-6">
              <Logo />
            </div>
            <p className="text-white/60 font-secondary text-sm md:text-base leading-relaxed mb-6 max-w-sm">
              Digitizing India's infrastructure development lifecycle. Real-time GIS tracking, AI-powered discrepancy detection, and transparent workflow automation.
            </p>
            <div className="flex items-center gap-2 text-[10px] font-mono text-[#ABFF02]/80 uppercase tracking-widest border border-[#ABFF02]/20 px-3 py-1.5 rounded bg-[#ABFF02]/5">
              <span>SIH26016 Verified Engine</span>
            </div>
          </motion.div>

          {/* Technology / Platform */}
          <motion.div variants={itemVariants} className="lg:col-span-2 lg:col-start-6">
            <h4 className="text-xs font-mono text-white/40 tracking-widest uppercase mb-6">Platform</h4>
            <ul className="space-y-4">
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Dashboard</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">AI Review</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">GIS Mapping</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">R&R Compensation</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Audit Trails</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Integrations</a></li>
            </ul>
          </motion.div>

          {/* Company */}
          <motion.div variants={itemVariants} className="lg:col-span-2">
            <h4 className="text-xs font-mono text-white/40 tracking-widest uppercase mb-6">Company</h4>
            <ul className="space-y-4">
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">About Project</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Services</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Documentation</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Support</a></li>
              <li><a href="#" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">Contact Us</a></li>
            </ul>
          </motion.div>

          {/* Reach / Contact */}
          <motion.div variants={itemVariants} className="lg:col-span-3 lg:col-start-10">
            <h4 className="text-xs font-mono text-white/40 tracking-widest uppercase mb-6">Reach Us</h4>
            <p className="text-white font-primary font-medium text-lg mb-6 leading-tight">
              Ready to transform your operations?
            </p>
            <a href="mailto:support@nlams.gov.in" className="flex items-center gap-3 text-white/70 hover:text-[#ABFF02] transition-colors font-secondary text-sm mb-6 w-fit">
              <Mail className="w-4 h-4" />
              support@nlams.gov.in
            </a>
            
            <button className="group w-full md:w-auto flex items-center justify-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-6 py-3 rounded-lg font-secondary font-medium text-sm transition-all mb-8 shadow-[0_0_20px_rgba(171,255,2,0.1)] hover:shadow-[0_0_30px_rgba(171,255,2,0.2)]">
              Request Portal Access
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            <div className="flex items-center gap-4">
              <a href="#" className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:border-white/30 hover:bg-white/5 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/></svg>
              </a>
              <a href="#" className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:border-white/30 hover:bg-white/5 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>
              </a>
              <a href="#" className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:border-white/30 hover:bg-white/5 transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/></svg>
              </a>
            </div>
          </motion.div>

        </div>

        {/* Bottom Area */}
        <motion.div 
          variants={itemVariants}
          className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-6"
        >
          <div className="text-white/40 font-secondary text-xs text-center md:text-left">
            © {new Date().getFullYear()} National Land Acquisition Management System. All rights reserved.
          </div>
          <div className="flex flex-wrap justify-center items-center gap-6">
            <a href="#" className="text-white/40 hover:text-white transition-colors font-secondary text-xs">
              Privacy Policy
            </a>
            <a href="#" className="text-white/40 hover:text-white transition-colors font-secondary text-xs">
              Terms of Service
            </a>
            <a href="#" className="text-white/40 hover:text-white transition-colors font-secondary text-xs">
              Security
            </a>
          </div>
        </motion.div>
      </motion.div>
    </footer>
  );
}
