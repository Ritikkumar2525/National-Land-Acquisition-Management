"use client";

import React from "react";
import Link from "next/link";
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
    transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export function Footer() {
  return (
    <footer
      id="reach-us"
      className="relative bg-[#052424] pt-32 pb-12 overflow-hidden border-t border-white/10"
    >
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
        <motion.div variants={itemVariants} className="flex justify-center mb-24">
          <div className="inline-flex items-center gap-3 px-4 py-2 border border-white/10 rounded-full bg-white/5 backdrop-blur-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#ABFF02]" />
            <span className="text-white/60 text-xs font-mono tracking-widest uppercase">
              Take Control of Your Operations
            </span>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 lg:gap-8 mb-24">
          {/* Left Side */}
          <motion.div variants={itemVariants} className="lg:col-span-4 flex flex-col items-start">
            <div className="mb-6">
              <Logo />
            </div>
            <p className="text-white/60 font-secondary text-sm md:text-base leading-relaxed mb-6 max-w-sm">
              Digitizing India&apos;s infrastructure development lifecycle. Real-time GIS tracking, AI-powered discrepancy detection, and transparent workflow automation.
            </p>
            <div className="flex items-center gap-2 text-[10px] font-mono text-[#ABFF02]/80 uppercase tracking-widest border border-[#ABFF02]/20 px-3 py-1.5 rounded bg-[#ABFF02]/5">
              <span>SIH26016 Verified Engine</span>
            </div>
          </motion.div>

          {/* Platform Modules */}
          <motion.div variants={itemVariants} className="lg:col-span-2 lg:col-start-6">
            <h4 className="text-xs font-mono text-white/40 tracking-widest uppercase mb-6">
              Platform
            </h4>
            <ul className="space-y-4">
              <li>
                <Link href="/dashboard" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Command Center
                </Link>
              </li>
              <li>
                <Link href="/ai-review" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  AI Verification
                </Link>
              </li>
              <li>
                <Link href="/map" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  WebGIS Mapping
                </Link>
              </li>
              <li>
                <Link href="/compensation" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Compensation
                </Link>
              </li>
              <li>
                <Link href="/rr" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  R&R Workflow
                </Link>
              </li>
              <li>
                <Link href="/audit" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Audit Trails
                </Link>
              </li>
            </ul>
          </motion.div>

          {/* Operations */}
          <motion.div variants={itemVariants} className="lg:col-span-2">
            <h4 className="text-xs font-mono text-white/40 tracking-widest uppercase mb-6">
              Operations
            </h4>
            <ul className="space-y-4">
              <li>
                <Link href="/#features" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Overview
                </Link>
              </li>
              <li>
                <Link href="/#capabilities" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Capabilities
                </Link>
              </li>
              <li>
                <Link href="/projects" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Active Projects
                </Link>
              </li>
              <li>
                <Link href="/documents" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Document Vault
                </Link>
              </li>
              <li>
                <Link href="/notifications" className="text-white/70 hover:text-white transition-colors text-sm font-secondary">
                  Notifications
                </Link>
              </li>
            </ul>
          </motion.div>

          {/* Reach Us */}
          <motion.div variants={itemVariants} className="lg:col-span-3 lg:col-start-10">
            <h4 className="text-xs font-mono text-white/40 tracking-widest uppercase mb-6">
              Reach Us
            </h4>
            <p className="text-white font-primary font-medium text-lg mb-6 leading-tight">
              Ready to transform your operations?
            </p>
            <a
              href="mailto:support@nlams.gov.in"
              className="flex items-center gap-3 text-white/70 hover:text-[#ABFF02] transition-colors font-secondary text-sm mb-6 w-fit"
            >
              <Mail className="w-4 h-4" />
              support@nlams.gov.in
            </a>

            <Link
              href="/signup"
              className="group w-full md:w-auto inline-flex items-center justify-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-6 py-3 rounded-lg font-secondary font-medium text-sm transition-all mb-6 shadow-[0_0_20px_rgba(171,255,2,0.1)] hover:shadow-[0_0_30px_rgba(171,255,2,0.2)]"
            >
              Request Portal Access
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>

            <div className="flex flex-wrap gap-2 text-[11px] font-mono text-white/50">
              <span className="px-2.5 py-1 rounded border border-white/10 bg-white/5">
                RFCTLARR 2013 Compliant
              </span>
              <span className="px-2.5 py-1 rounded border border-white/10 bg-white/5">
                SHA-256 Ledger
              </span>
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
            <Link href="/login" className="text-white/40 hover:text-white transition-colors font-secondary text-xs">
              Official Sign In
            </Link>
            <Link href="/audit" className="text-white/40 hover:text-white transition-colors font-secondary text-xs">
              Security & Hash Ledger
            </Link>
            <Link href="/api/health" className="text-white/40 hover:text-white transition-colors font-secondary text-xs">
              Service Status
            </Link>
          </div>
        </motion.div>
      </motion.div>
    </footer>
  );
}
