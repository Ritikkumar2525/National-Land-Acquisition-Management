"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Logo } from "@/components/ui/Logo";
import {
  LayoutDashboard,
  FolderKanban,
  Map,
  IndianRupee,
  Users,
  HeartHandshake,
  Landmark,
  FileText,
  Brain,
  ClipboardList,
  Shield,
  ChevronRight,
  ArrowLeft
} from "lucide-react";

const navGroups = [
  {
    label: "Core Platform",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/projects", label: "Proposals & Projects", icon: FolderKanban },
      { href: "/map", label: "WebGIS Tracking", icon: Map },
    ],
  },
  {
    label: "Acquisition Workflow",
    items: [
      { href: "/compensation", label: "Compensation", icon: IndianRupee },
      { href: "/families", label: "Affected Families", icon: Users },
      { href: "/rr", label: "R&R Workflow", icon: HeartHandshake },
      { href: "/possession", label: "Possession Records", icon: Landmark },
    ],
  },
  {
    label: "Intelligence & Audit",
    items: [
      { href: "/documents", label: "Document Vault", icon: FileText },
      { href: "/ai-review", label: "Agentic AI Review", icon: Brain, badge: "2" },
      { href: "/audit", label: "System Audit Log", icon: ClipboardList },
    ],
  }
];

export function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-72 bg-[#052424] border-r border-white/5 flex flex-col h-full text-white overflow-hidden relative z-20">
      {/* Decorative Gradient */}
      <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-[#ABFF02]/5 to-transparent pointer-events-none" />
      
      {/* Logo Area */}
      <div className="h-16 flex items-center px-6 border-b border-white/5 shrink-0 relative">
        <Link href="/dashboard" className="transition-opacity hover:opacity-80">
          <Logo />
        </Link>
      </div>

      {/* Back to Website Button */}
      <div className="px-4 py-4 border-b border-white/5 shrink-0">
        <Link 
          href="/" 
          className="flex items-center justify-center gap-2 w-full py-2 bg-white/5 hover:bg-[#ABFF02]/10 border border-white/10 hover:border-[#ABFF02]/30 rounded-lg text-sm text-white/70 hover:text-[#ABFF02] transition-all font-secondary group shadow-sm hover:shadow-[0_0_15px_rgba(171,255,2,0.1)]"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Main Website
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-6 px-4 space-y-8 scrollbar-hide relative z-10">
        {navGroups.map((group, idx) => (
          <div key={idx}>
            <h3 className="px-3 text-[10px] uppercase tracking-widest font-mono text-white/40 mb-3">
              {group.label}
            </h3>
            <div className="space-y-1">
              {group.items.map((item) => {
                const isActive = pathname === item.href;
                const Icon = item.icon;
                
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-all duration-200 group relative overflow-hidden",
                      isActive 
                        ? "text-[#ABFF02] bg-[#ABFF02]/5 border border-[#ABFF02]/20 shadow-[0_0_15px_rgba(171,255,2,0.05)]" 
                        : "text-white/60 hover:text-white hover:bg-white/5 border border-transparent"
                    )}
                  >
                    {isActive && (
                      <motion.div 
                        layoutId="sidebar-active" 
                        className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#ABFF02]"
                      />
                    )}
                    <div className="flex items-center gap-3 z-10">
                      <Icon className={cn("w-4 h-4", isActive ? "opacity-100" : "opacity-70 group-hover:opacity-100")} />
                      <span className="font-secondary tracking-wide">{item.label}</span>
                    </div>
                    
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#FB6B3C]/20 text-[#FB6B3C] text-[10px] font-mono border border-[#FB6B3C]/30">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Section */}
      <div className="p-4 border-t border-white/5 shrink-0 bg-black/20">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/5 border border-white/5 cursor-pointer hover:bg-white/10 transition-colors">
          <div className="w-8 h-8 rounded-full bg-[#ABFF02]/20 border border-[#ABFF02]/40 flex items-center justify-center text-[#ABFF02] font-mono text-sm">
            RK
          </div>
          <div className="flex-1 overflow-hidden">
            <p className="text-sm font-medium text-white truncate font-secondary">Ritik Kumar</p>
            <p className="text-[10px] text-white/40 uppercase tracking-wider font-mono truncate">Central Ministry</p>
          </div>
          <ChevronRight className="w-4 h-4 text-white/30" />
        </div>
      </div>
    </aside>
  );
}
