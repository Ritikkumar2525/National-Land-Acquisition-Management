"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { 
  IndianRupee, Search, Filter, Download, 
  CheckCircle2, Clock, ShieldCheck, ArrowUpRight, 
  Wallet, Landmark, AlertCircle
} from "lucide-react";
import { mockCompensations, mockProjects } from "@/lib/mock-data";

export default function CompensationPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Calculate aggregates
  const totalAssessed = mockCompensations.reduce((sum, comp) => sum + comp.assessedAmount, 0);
  const totalDisbursed = mockCompensations.reduce((sum, comp) => sum + comp.disbursedAmount, 0);
  const pendingAmount = totalAssessed - totalDisbursed;

  // Filter logic
  const filteredCompensations = mockCompensations.filter(comp => {
    const matchesSearch = comp.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          comp.parcelId.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || comp.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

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
            <IndianRupee className="w-6 h-6 text-[#ABFF02]" />
            Compensation & Awards
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Manage land acquisition compensation assessments and disbursements.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary">
            <Wallet className="w-4 h-4" />
            Process Payment
          </button>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Landmark className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total Assessed Value</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{formatCurrency(totalAssessed)}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Across {mockCompensations.length} total parcels</p>
        </div>
        
        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <ShieldCheck className="w-16 h-16 text-[#ABFF02]" />
          </div>
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1">Total Disbursed</p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{formatCurrency(totalDisbursed)}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3" /> {(totalDisbursed / totalAssessed * 100).toFixed(1)}% completion rate
          </p>
        </div>

        <div className="bg-[#FB6B3C]/5 backdrop-blur-md border border-[#FB6B3C]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <AlertCircle className="w-16 h-16 text-[#FB6B3C]" />
          </div>
          <p className="text-[10px] font-mono text-[#FB6B3C]/70 uppercase tracking-widest mb-1">Pending Disbursement</p>
          <h3 className="text-2xl font-medium text-[#FB6B3C] font-secondary">{formatCurrency(pendingAmount)}</h3>
          <p className="text-xs text-[#FB6B3C]/50 mt-2 font-secondary">Requires authorization</p>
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
              placeholder="Search by owner name or parcel ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-black/40 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            />
          </div>
          <div className="flex items-center gap-3">
            <Filter className="w-4 h-4 text-white/40" />
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary appearance-none"
            >
              <option value="all">All Statuses</option>
              <option value="disbursed">Disbursed</option>
              <option value="approved">Approved</option>
              <option value="assessed">Assessed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-mono text-white/40 uppercase tracking-widest bg-white/[0.02]">
                <th className="p-4 font-normal">Beneficiary & Parcel</th>
                <th className="p-4 font-normal">Project</th>
                <th className="p-4 font-normal text-right">Assessed Amount</th>
                <th className="p-4 font-normal text-right">Disbursed Amount</th>
                <th className="p-4 font-normal">Status</th>
                <th className="p-4 font-normal text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredCompensations.map((comp) => {
                const project = mockProjects.find(p => p.id === comp.projectId);
                
                return (
                  <tr key={comp.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="p-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-white font-secondary">{comp.ownerName}</span>
                        <span className="text-xs text-white/40 font-mono mt-0.5">{comp.parcelId}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-white/70 font-secondary truncate max-w-[150px] block">
                        {project?.name || comp.projectId}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <span className="text-sm text-white font-mono">{formatCurrency(comp.assessedAmount)}</span>
                    </td>
                    <td className="p-4 text-right">
                      <span className={`text-sm font-mono ${comp.disbursedAmount > 0 ? 'text-[#ABFF02]' : 'text-white/40'}`}>
                        {comp.disbursedAmount > 0 ? formatCurrency(comp.disbursedAmount) : '—'}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {comp.status === 'disbursed' && (
                          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#ABFF02]/10 border border-[#ABFF02]/20 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider">
                            <CheckCircle2 className="w-3 h-3" /> Disbursed
                          </span>
                        )}
                        {comp.status === 'approved' && (
                          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#3b82f6]/10 border border-[#3b82f6]/20 text-[#3b82f6] text-[10px] font-mono uppercase tracking-wider">
                            <ShieldCheck className="w-3 h-3" /> Approved
                          </span>
                        )}
                        {comp.status === 'assessed' && (
                          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 text-[#FB6B3C] text-[10px] font-mono uppercase tracking-wider">
                            <Clock className="w-3 h-3" /> Assessed
                          </span>
                        )}
                        {comp.status === 'pending' && (
                          <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/10 border border-white/20 text-white/60 text-[10px] font-mono uppercase tracking-wider">
                            <Clock className="w-3 h-3" /> Pending
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <button className="text-xs text-[#ABFF02] opacity-0 group-hover:opacity-100 transition-opacity hover:underline font-secondary">
                        View Details
                      </button>
                    </td>
                  </tr>
                );
              })}
              
              {filteredCompensations.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/40 font-secondary text-sm">
                    No compensation records found matching your criteria.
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
