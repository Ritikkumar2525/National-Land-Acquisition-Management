"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Landmark, Search, Filter, ShieldCheck, 
  Map, FileText, CheckCircle2, ChevronRight, Download, X, Stamp, ShieldAlert
} from "lucide-react";
import { mockPossessions, mockParcels, mockProjects } from "@/lib/mock-data";

export default function PossessionPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedCertificate, setSelectedCertificate] = useState<any>(null);

  // Calculate aggregates
  const totalPossessions = mockPossessions.length;
  const takenCount = mockPossessions.filter(p => p.status === 'taken').length;
  const recordedCount = mockPossessions.filter(p => p.status === 'recorded').length;

  // Filter logic
  const filteredPossessions = mockPossessions.filter(poss => {
    const parcel = mockParcels.find(p => p.id === poss.parcelId);
    const searchString = `${poss.id} ${poss.parcelId} ${poss.authority} ${parcel?.ownerName || ''}`.toLowerCase();
    
    const matchesSearch = searchString.includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || poss.status === statusFilter;
    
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

  const formatDate = (isoString?: string) => {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleDateString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric'
    });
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
            <Landmark className="w-6 h-6 text-[#ABFF02]" />
            Possession Records
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Manage physical land possession, transfer of titles, and regulatory authority handovers.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary">
            <Download className="w-4 h-4" />
            Export Log
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary">
            <ShieldCheck className="w-4 h-4" />
            Record New Possession
          </button>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Map className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total Parcels Handed Over</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{totalPossessions}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Legally transferred to authorities</p>
        </div>
        
        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <ShieldCheck className="w-16 h-16 text-[#ABFF02]" />
          </div>
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1">Physical Possession Taken</p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{takenCount}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary">
            {totalPossessions > 0 ? ((takenCount / totalPossessions) * 100).toFixed(1) : 0}% of total transfers
          </p>
        </div>

        <div className="bg-[#5DFBC1]/5 backdrop-blur-md border border-[#5DFBC1]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <FileText className="w-16 h-16 text-[#5DFBC1]" />
          </div>
          <p className="text-[10px] font-mono text-[#5DFBC1]/70 uppercase tracking-widest mb-1">Possession Recorded</p>
          <h3 className="text-2xl font-medium text-[#5DFBC1] font-secondary">{recordedCount}</h3>
          <p className="text-xs text-[#5DFBC1]/50 mt-2 font-secondary">Documented but pending physical handover</p>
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
              placeholder="Search by ID, parcel, or authority..."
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
              <option value="taken">Physical Possession Taken</option>
              <option value="recorded">Recorded in Registry</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-mono text-white/40 uppercase tracking-widest bg-white/[0.02]">
                <th className="p-4 font-normal">Possession ID</th>
                <th className="p-4 font-normal">Associated Parcel</th>
                <th className="p-4 font-normal">Authority / Agency</th>
                <th className="p-4 font-normal">Possession Date</th>
                <th className="p-4 font-normal">Status</th>
                <th className="p-4 font-normal text-right">Certificate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredPossessions.map((poss) => {
                const parcel = mockParcels.find(p => p.id === poss.parcelId);
                const project = mockProjects.find(p => p.id === poss.projectId);
                
                return (
                  <tr key={poss.id} className="hover:bg-white/[0.02] transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
                          <Landmark className="w-4 h-4" />
                        </div>
                        <span className="text-sm font-mono text-white">{poss.id}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-white font-secondary bg-white/5 px-2 py-0.5 rounded w-fit border border-white/10">
                          {parcel?.identifier || poss.parcelId}
                        </span>
                        <span className="text-xs text-white/40 mt-1 truncate max-w-[150px]">
                          {project?.name}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-white/80 font-secondary flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-white/40" />
                        {poss.authority}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-sm text-white/60 font-mono">
                        {formatDate(poss.possessionDate)}
                      </span>
                    </td>
                    <td className="p-4">
                      {poss.status === 'taken' ? (
                        <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#ABFF02]/10 border border-[#ABFF02]/20 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider w-fit">
                          <CheckCircle2 className="w-3 h-3" /> Taken
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#5DFBC1]/10 border border-[#5DFBC1]/20 text-[#5DFBC1] text-[10px] font-mono uppercase tracking-wider w-fit">
                          <FileText className="w-3 h-3" /> Recorded
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {poss.documents.length > 0 ? (
                        <button onClick={() => setSelectedCertificate(poss)} className="text-xs text-[#ABFF02] opacity-0 group-hover:opacity-100 transition-opacity hover:underline font-secondary flex items-center justify-end gap-1 ml-auto">
                          <FileText className="w-3.5 h-3.5" /> View Certificate
                        </button>
                      ) : (
                        <span className="text-xs text-white/20 font-secondary">No document</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              
              {filteredPossessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/40 font-secondary text-sm">
                    No possession records found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* MODALS OVERLAY */}
      <AnimatePresence>
        {selectedCertificate && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedCertificate(null)} />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between p-6 border-b border-white/5 bg-black/20">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-[#5DFBC1]/10 border border-[#5DFBC1]/20 flex items-center justify-center text-[#5DFBC1]">
                    <Stamp className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white">Certificate of Possession</h2>
                    <p className="text-sm text-white/50 mt-1 font-mono">ID: {selectedCertificate.id} • {mockProjects.find(p => p.id === selectedCertificate.projectId)?.name}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedCertificate(null)} className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body - Styled like a formal document */}
              <div className="p-8 overflow-y-auto bg-white/[0.02]">
                
                <div className="border-2 border-white/10 p-8 rounded bg-black/20 relative overflow-hidden">
                  {/* Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                    <ShieldCheck className="w-96 h-96" />
                  </div>

                  <div className="text-center mb-8">
                    <h3 className="text-2xl font-serif text-white uppercase tracking-widest border-b border-white/10 pb-4 inline-block">Official Handover Record</h3>
                  </div>

                  <div className="space-y-6 relative z-10">
                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Date of Record</span>
                      <span className="text-sm font-mono text-white/90">{new Date(selectedCertificate.possessionDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Acquired Parcel</span>
                      <span className="text-sm font-mono text-[#ABFF02] bg-[#ABFF02]/10 px-2 py-0.5 rounded border border-[#ABFF02]/20">
                        {mockParcels.find(p => p.id === selectedCertificate.parcelId)?.identifier || selectedCertificate.parcelId}
                      </span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Original Owner</span>
                      <span className="text-sm font-secondary text-white/90">
                        {mockParcels.find(p => p.id === selectedCertificate.parcelId)?.ownerName || 'Unknown Owner'}
                      </span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Handover Authority</span>
                      <span className="text-sm font-secondary text-white/90 font-medium">
                        {selectedCertificate.authority}
                      </span>
                    </div>

                    <div className="mt-8 p-4 bg-[#5DFBC1]/5 border border-[#5DFBC1]/20 rounded text-sm text-[#5DFBC1]/80 font-secondary leading-relaxed italic text-center">
                      "This document certifies that physical and legal possession of the aforementioned land parcel has been successfully transferred to the designated authority free from all encumbrances, pursuant to the Land Acquisition Act."
                    </div>

                    <div className="flex justify-between items-center mt-12 pt-8">
                      <div className="text-center">
                        <div className="w-32 h-px bg-white/20 mb-2 mx-auto" />
                        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Land Acquisition Officer</p>
                      </div>
                      
                      <div className="w-16 h-16 rounded-full border border-[#FB6B3C]/40 flex items-center justify-center text-[#FB6B3C]/40 transform -rotate-12">
                        <span className="text-[10px] font-mono uppercase tracking-widest font-bold">VERIFIED</span>
                      </div>

                      <div className="text-center">
                        <div className="w-32 h-px bg-white/20 mb-2 mx-auto" />
                        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Authority Signatory</p>
                      </div>
                    </div>
                  </div>

                </div>

              </div>
              
              <div className="p-4 border-t border-white/5 bg-black/20 flex justify-end gap-3">
                <button onClick={() => setSelectedCertificate(null)} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors">Close</button>
                <button className="px-4 py-2 bg-white text-black hover:bg-white/90 font-medium rounded-lg text-sm transition-colors flex items-center gap-2">
                  <Download className="w-4 h-4" /> Download PDF
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

