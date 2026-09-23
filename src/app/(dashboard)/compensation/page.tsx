"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  IndianRupee, Search, Filter, Download, 
  CheckCircle2, Clock, ShieldCheck, ArrowUpRight, 
  Wallet, Landmark, AlertCircle, X, FileText
} from "lucide-react";
import { mockCompensations, mockProjects } from "@/lib/mock-data";

export default function CompensationPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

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
                      <button onClick={() => setSelectedRecord(comp)} className="text-xs text-[#ABFF02] opacity-0 group-hover:opacity-100 transition-opacity hover:underline font-secondary">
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

      {/* MODALS OVERLAY */}
      <AnimatePresence>
        {selectedRecord && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedRecord(null)} />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between p-6 border-b border-white/5 bg-black/20">
                <div>
                  <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                    Compensation Details
                    {selectedRecord.status === 'disbursed' && <span className="px-2 py-0.5 rounded text-[10px] bg-[#ABFF02]/20 text-[#ABFF02] border border-[#ABFF02]/30 uppercase tracking-widest font-mono">Disbursed</span>}
                    {selectedRecord.status === 'pending' && <span className="px-2 py-0.5 rounded text-[10px] bg-white/10 text-white/60 border border-white/20 uppercase tracking-widest font-mono">Pending</span>}
                    {selectedRecord.status === 'assessed' && <span className="px-2 py-0.5 rounded text-[10px] bg-[#FB6B3C]/20 text-[#FB6B3C] border border-[#FB6B3C]/30 uppercase tracking-widest font-mono">Assessed</span>}
                    {selectedRecord.status === 'approved' && <span className="px-2 py-0.5 rounded text-[10px] bg-[#3b82f6]/20 text-[#3b82f6] border border-[#3b82f6]/30 uppercase tracking-widest font-mono">Approved</span>}
                  </h2>
                  <p className="text-sm text-white/50 mt-1 font-mono">{selectedRecord.parcelId} • {mockProjects.find(p => p.id === selectedRecord.projectId)?.name}</p>
                </div>
                <button onClick={() => setSelectedRecord(null)} className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-6">
                
                {/* Beneficiary Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Beneficiary</p>
                    <p className="text-base text-white font-medium">{selectedRecord.ownerName}</p>
                    <p className="text-xs text-white/40 mt-1 font-mono">Aadhar: XXXX-XXXX-4921</p>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Bank Account</p>
                    <p className="text-base text-white font-medium">State Bank of India</p>
                    <p className="text-xs text-white/40 mt-1 font-mono">Acct: *******8832 | IFSC: SBIN000123</p>
                  </div>
                </div>

                {/* Calculation Breakdown */}
                <div className="bg-black/40 border border-white/10 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-white/5 bg-white/[0.02]">
                    <h3 className="text-sm font-medium text-white flex items-center gap-2"><FileText className="w-4 h-4 text-[#5DFBC1]"/> Assessment Breakdown</h3>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-white/60">Base Land Value (Guideline)</span>
                      <span className="text-white font-mono">{formatCurrency(selectedRecord.assessedAmount * 0.4)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-white/60">Solatium (100% of Base)</span>
                      <span className="text-white font-mono">{formatCurrency(selectedRecord.assessedAmount * 0.4)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-white/60">Structures & Assets Valuation</span>
                      <span className="text-white font-mono">{formatCurrency(selectedRecord.assessedAmount * 0.2)}</span>
                    </div>
                    <div className="pt-3 border-t border-white/10 flex justify-between items-center">
                      <span className="text-white font-medium">Total Assessed Value</span>
                      <span className="text-xl text-[#ABFF02] font-mono">{formatCurrency(selectedRecord.assessedAmount)}</span>
                    </div>
                  </div>
                </div>

                {/* Status Timeline */}
                <div className="bg-black/40 border border-white/10 rounded-xl p-5">
                  <h3 className="text-sm font-medium text-white mb-4">Payment Trail</h3>
                  <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px before:h-full before:w-0.5 before:bg-white/10">
                    <div className="relative flex items-center gap-4">
                      <div className="w-4 h-4 rounded-full border-2 border-[#5DFBC1] bg-[#0a1414] shrink-0 z-10" />
                      <div>
                        <p className="text-sm text-white font-medium">Assessment Finalized</p>
                        <p className="text-xs text-white/40 font-mono mt-0.5">2026-08-15 by LAO Udaipur</p>
                      </div>
                    </div>
                    <div className="relative flex items-center gap-4">
                      <div className={`w-4 h-4 rounded-full border-2 ${['approved', 'disbursed'].includes(selectedRecord.status) ? 'border-[#5DFBC1] bg-[#0a1414]' : 'border-white/20 bg-[#0a1414]'} shrink-0 z-10`} />
                      <div>
                        <p className={`text-sm font-medium ${['approved', 'disbursed'].includes(selectedRecord.status) ? 'text-white' : 'text-white/40'}`}>Financial Approval</p>
                        {['approved', 'disbursed'].includes(selectedRecord.status) && <p className="text-xs text-white/40 font-mono mt-0.5">2026-08-20 by Ministry of Finance</p>}
                      </div>
                    </div>
                    <div className="relative flex items-center gap-4">
                      <div className={`w-4 h-4 rounded-full border-2 ${selectedRecord.status === 'disbursed' ? 'border-[#ABFF02] bg-[#ABFF02]' : 'border-white/20 bg-[#0a1414]'} shrink-0 z-10`} />
                      <div>
                        <p className={`text-sm font-medium ${selectedRecord.status === 'disbursed' ? 'text-[#ABFF02]' : 'text-white/40'}`}>Fund Disbursed</p>
                        {selectedRecord.status === 'disbursed' && <p className="text-xs text-white/40 font-mono mt-0.5">UTR: SBIN4928189392 • 2026-09-01</p>}
                      </div>
                    </div>
                  </div>
                </div>

              </div>
              
              <div className="p-4 border-t border-white/5 bg-black/20 flex justify-end gap-3">
                <button onClick={() => setSelectedRecord(null)} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors">Close</button>
                {selectedRecord.status !== 'disbursed' && (
                   <button className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-medium rounded-lg text-sm transition-colors">Authorize Payment</button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

