"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ClipboardList, Calendar, User, Filter, Search, Shield, ArrowRight, Server } from "lucide-react";
import { mockAuditLogs } from "@/lib/mock-data";

export default function AuditPage() {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredLogs = mockAuditLogs.filter(log => 
    log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.entity.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 text-white pb-12 h-[calc(100vh-80px)] overflow-y-auto custom-scrollbar pr-2">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-full mb-4">
            <Shield className="w-4 h-4 text-white/70" />
            <span className="text-xs font-mono text-white/70 uppercase tracking-wider">
              System Audit Trail
            </span>
          </div>
          <h1 className="text-3xl font-semibold text-white tracking-tight font-secondary">Immutable Activity Log</h1>
          <p className="text-white/50 mt-1 text-sm max-w-2xl">
            Cryptographically secure record of all system events, role-based access actions, and data mutations.
          </p>
        </div>
        <button className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white border border-white/10 px-5 py-2.5 rounded-lg transition-colors font-medium text-sm">
          <DownloadIcon className="w-4 h-4" />
          Export Ledger
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-lg">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search logs by action, user, or entity..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:ring-1 focus:ring-[#ABFF02]/50 focus:border-[#ABFF02]/50 outline-none transition-all font-secondary"
          />
        </div>
        <div className="flex gap-2">
          <select className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer appearance-none font-secondary min-w-[150px]">
            <option value="" className="bg-[#052424]">All Severities</option>
            <option value="info" className="bg-[#052424]">Info</option>
            <option value="warning" className="bg-[#052424]">Warning</option>
            <option value="critical" className="bg-[#052424]">Critical</option>
          </select>
          <select className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer appearance-none font-secondary min-w-[150px]">
            <option value="" className="bg-[#052424]">All Modules</option>
            <option value="auth" className="bg-[#052424]">Authentication</option>
            <option value="projects" className="bg-[#052424]">Projects</option>
            <option value="gis" className="bg-[#052424]">GIS / Parcels</option>
            <option value="ai" className="bg-[#052424]">Agentic AI</option>
          </select>
        </div>
      </div>

      {/* Audit Timeline List */}
      <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden p-6">
        <div className="space-y-6 relative before:absolute before:inset-y-0 before:left-8 before:w-[1px] before:bg-white/10">
          {filteredLogs.map((log) => (
            <div key={log.id} className="relative flex gap-6 z-10 group">
              {/* Timeline marker */}
              <div className="flex flex-col items-center mt-1">
                <div className="w-4 h-4 rounded-full bg-[#052424] border-[3px] border-[#ABFF02] shrink-0 shadow-[0_0_10px_rgba(171,255,2,0.3)]" />
              </div>
              
              {/* Content Card */}
              <div className="flex-1 bg-white/5 border border-white/5 hover:border-white/20 rounded-xl p-5 transition-colors">
                <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-white font-medium font-secondary tracking-wide">
                      {log.action}
                    </span>
                    <span className="text-white/40 text-sm flex items-center gap-1 font-mono">
                      <ArrowRight className="w-3 h-3" /> {log.entity}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono text-white/50 uppercase tracking-widest">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-white/30" />
                      {new Date(log.timestamp).toLocaleString("en-IN")}
                    </span>
                    <span className="px-2 py-1 rounded bg-[#ABFF02]/10 text-[#ABFF02] border border-[#ABFF02]/20">
                      SYS_LOG
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm text-white/60 font-secondary">
                  <span className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-md border border-white/5">
                    <User className="w-3.5 h-3.5 text-[#ABFF02]" />
                    {log.user}
                  </span>
                  <span className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-md border border-white/5">
                    <Server className="w-3.5 h-3.5 text-[#5DFBC1]" />
                    {log.ipAddress}
                  </span>
                </div>

                {log.details && (
                  <div className="mt-4 p-3 bg-black/50 border border-white/5 rounded-lg text-xs font-mono text-white/40 whitespace-pre-wrap">
                    {log.details}
                  </div>
                )}
              </div>
            </div>
          ))}
          {filteredLogs.length === 0 && (
            <div className="py-12 text-center text-white/40 font-secondary relative z-10 bg-[#052424]">
              No audit logs match your search.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DownloadIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  )
}
