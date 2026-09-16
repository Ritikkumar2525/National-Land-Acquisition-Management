"use client";

import React from "react";
import { Bell, Search, Shield, Info } from "lucide-react";
import { usePathname } from "next/navigation";

export function DashboardTopbar() {
  const pathname = usePathname();
  
  // Format pathname for header display
  const title = pathname === '/dashboard' 
    ? 'System Overview' 
    : pathname.split('/').pop()?.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Dashboard';

  return (
    <header className="h-16 flex items-center justify-between pl-6 pr-16 md:pr-6 bg-[#052424] border-b border-white/5 shrink-0 z-10 sticky top-0">
      
      {/* Current Page Title */}
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-secondary font-medium text-white tracking-wide">
          {title}
        </h1>
        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10">
          <Shield className="w-3.5 h-3.5 text-[#ABFF02]" />
          <span className="text-xs font-mono text-white/60">Secure Connection</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4">
        <div className="relative hidden md:block">
          <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            type="text" 
            placeholder="Search proposals, parcels..." 
            className="w-64 bg-black/40 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
          />
        </div>

        <button className="p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
          <Info className="w-5 h-5" />
        </button>

        <button className="relative p-2 text-white/60 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#FB6B3C] rounded-full border-2 border-[#052424]" />
        </button>
      </div>
    </header>
  );
}
