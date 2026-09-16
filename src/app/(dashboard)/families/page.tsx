"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { 
  Users, Search, Filter, Home, UserPlus, 
  MapPin, CheckCircle2, AlertCircle, FileText,
  Activity, Download
} from "lucide-react";
import { mockFamilies, mockProjects } from "@/lib/mock-data";

export default function FamiliesPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [rrFilter, setRrFilter] = useState("all");

  // Calculate aggregates
  const totalFamilies = mockFamilies.length;
  const totalIndividuals = mockFamilies.reduce((sum, fam) => sum + fam.members, 0);
  const rehabilitatedCount = mockFamilies.filter(f => f.rrStatus === 'rehabilitated' || f.rrStatus === 'resettled').length;

  // Filter logic
  const filteredFamilies = mockFamilies.filter(fam => {
    const matchesSearch = fam.headOfFamily.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          fam.parcelId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = rrFilter === "all" || fam.rrStatus === rrFilter;
    return matchesSearch && matchesStatus;
  });

  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVars = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4 } }
  };

  return (
    <motion.div 
      className="max-w-7xl mx-auto space-y-6 pb-12"
      variants={containerVars}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={itemVars} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium font-secondary text-white tracking-wide flex items-center gap-3">
            <Users className="w-6 h-6 text-[#ABFF02]" />
            Affected Families
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Manage registries, household structures, and rehabilitation tracking.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary">
            <Download className="w-4 h-4" />
            Export Registry
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary">
            <UserPlus className="w-4 h-4" />
            Add Household
          </button>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Home className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Registered Households</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{totalFamilies}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary flex items-center gap-1">
            <Activity className="w-3 h-3" /> Across {mockProjects.length} active projects
          </p>
        </div>
        
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Users className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total Individuals (PAHs)</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{totalIndividuals}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Project Affected Households</p>
        </div>

        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <CheckCircle2 className="w-16 h-16 text-[#ABFF02]" />
          </div>
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1">Rehabilitated / Resettled</p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{rehabilitatedCount}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary">
            {((rehabilitatedCount / totalFamilies) * 100).toFixed(1)}% R&R completion rate
          </p>
        </div>
      </motion.div>

      {/* Main Table Area */}
      <motion.div variants={itemVars} className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden flex flex-col">
        
        {/* Filters */}
        <div className="p-4 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between bg-white/[0.02]">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Search by head of family or parcel..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-black/40 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            />
          </div>
          <div className="flex items-center gap-3">
            <Filter className="w-4 h-4 text-white/40" />
            <select 
              value={rrFilter}
              onChange={(e) => setRrFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary appearance-none"
            >
              <option value="all">All R&R Statuses</option>
              <option value="identified">Identified</option>
              <option value="surveyed">Surveyed</option>
              <option value="plan-prepared">Plan Prepared</option>
              <option value="in-progress">In Progress</option>
              <option value="resettled">Resettled</option>
              <option value="rehabilitated">Rehabilitated</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-mono text-white/40 uppercase tracking-widest bg-white/[0.02]">
                <th className="p-4 font-normal">Head of Family</th>
                <th className="p-4 font-normal">Members</th>
                <th className="p-4 font-normal">Address / Locality</th>
                <th className="p-4 font-normal">Associated Parcel</th>
                <th className="p-4 font-normal">R&R Status</th>
                <th className="p-4 font-normal text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredFamilies.map((fam) => {
                const isComplete = fam.rrStatus === 'rehabilitated' || fam.rrStatus === 'resettled';
                
                return (
                  <tr key={fam.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 font-mono text-xs">
                          {fam.headOfFamily.charAt(0)}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-white font-secondary">{fam.headOfFamily}</span>
                          <span className="text-xs text-white/40 font-mono mt-0.5">{fam.id}</span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-white font-mono flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-white/40" />
                        {fam.members}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-white/70 font-secondary flex items-start gap-1.5 max-w-[200px] truncate">
                        <MapPin className="w-3.5 h-3.5 text-white/40 shrink-0 mt-0.5" />
                        <span className="truncate">{fam.address}</span>
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-white/70 font-mono bg-white/5 px-2 py-1 rounded border border-white/10">
                        {fam.parcelId}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-1.5">
                        <span className={`w-fit flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono uppercase tracking-wider border
                          ${isComplete ? 'bg-[#ABFF02]/10 border-[#ABFF02]/20 text-[#ABFF02]' : 'bg-white/5 border-white/10 text-white/60'}
                        `}>
                          {isComplete ? <CheckCircle2 className="w-3 h-3" /> : <Activity className="w-3 h-3" />} 
                          {fam.rrStatus.replace('-', ' ')}
                        </span>
                        {/* Compensation tiny indicator */}
                        <span className={`text-[9px] font-mono uppercase tracking-widest flex items-center gap-1
                          ${fam.compensationStatus === 'disbursed' ? 'text-[#ABFF02]/70' : 'text-[#FB6B3C]/70'}
                        `}>
                          {fam.compensationStatus === 'disbursed' ? 'Comp: Disbursed' : `Comp: ${fam.compensationStatus}`}
                        </span>
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button className="text-xs text-[#ABFF02] opacity-0 group-hover:opacity-100 transition-opacity hover:underline font-secondary flex items-center justify-end gap-1 ml-auto">
                        <FileText className="w-3.5 h-3.5" /> Dossier
                      </button>
                    </td>
                  </tr>
                );
              })}
              
              {filteredFamilies.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/40 font-secondary text-sm">
                    No family records found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </motion.div>
  );
}
