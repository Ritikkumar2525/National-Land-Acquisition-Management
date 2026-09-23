"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  HeartHandshake, Search, Filter, Home, Briefcase, 
  CheckCircle2, Clock, Calendar, Download, ChevronRight, X, User, MapPin, Activity, FileText
} from "lucide-react";
import { mockRRRecords, mockFamilies, mockProjects } from "@/lib/mock-data";

export default function RRPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedRR, setSelectedRR] = useState<any>(null);

  // Calculate aggregates
  const totalRecords = mockRRRecords.length;
  const resettlementCount = mockRRRecords.filter(r => r.type === 'resettlement').length;
  const rehabCount = mockRRRecords.filter(r => r.type === 'rehabilitation').length;
  const completedCount = mockRRRecords.filter(r => r.status === 'rehabilitated' || r.status === 'resettled').length;

  // Filter logic
  const filteredRecords = mockRRRecords.filter(record => {
    const family = mockFamilies.find(f => f.id === record.familyId);
    const searchString = `${family?.headOfFamily || ''} ${record.familyId}`.toLowerCase();
    
    const matchesSearch = searchString.includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "all" || record.type === typeFilter;
    
    return matchesSearch && matchesType;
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
            <HeartHandshake className="w-6 h-6 text-[#ABFF02]" />
            Rehabilitation & Resettlement
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Track alternative housing, employment generation, and socio-economic restoration.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary">
            <Download className="w-4 h-4" />
            Export Report
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary">
            Initiate R&R Plan
          </button>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total R&R Plans</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{totalRecords}</h3>
          <div className="mt-2 w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-white/30 h-full w-full" />
          </div>
        </div>
        
        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1 flex items-center gap-1.5">
            <Home className="w-3 h-3" /> Resettlements
          </p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{resettlementCount}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary">Alternative housing provided</p>
        </div>

        <div className="bg-[#5DFBC1]/5 backdrop-blur-md border border-[#5DFBC1]/20 rounded-xl p-5 relative overflow-hidden group">
          <p className="text-[10px] font-mono text-[#5DFBC1]/70 uppercase tracking-widest mb-1 flex items-center gap-1.5">
            <Briefcase className="w-3 h-3" /> Rehabilitations
          </p>
          <h3 className="text-2xl font-medium text-[#5DFBC1] font-secondary">{rehabCount}</h3>
          <p className="text-xs text-[#5DFBC1]/50 mt-2 font-secondary">Employment & skill training</p>
        </div>

        <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Overall Completion</p>
          <h3 className="text-2xl font-medium text-white font-secondary">
            {totalRecords > 0 ? ((completedCount / totalRecords) * 100).toFixed(1) : 0}%
          </h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Successfully delivered</p>
        </div>
      </motion.div>

      {/* Main Content Area */}
      <motion.div variants={itemVars} className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden flex flex-col">
        
        {/* Filters */}
        <div className="p-4 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between bg-white/[0.02]">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Search by family head or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-black/40 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            />
          </div>
          <div className="flex items-center gap-3">
            <Filter className="w-4 h-4 text-white/40" />
            <select 
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary appearance-none"
            >
              <option value="all">All R&R Types</option>
              <option value="resettlement">Resettlement (Housing)</option>
              <option value="rehabilitation">Rehabilitation (Livelihood)</option>
            </select>
          </div>
        </div>

        {/* List View */}
        <div className="divide-y divide-white/5 custom-scrollbar overflow-y-auto max-h-[600px]">
          {filteredRecords.map((record) => {
            const family = mockFamilies.find(f => f.id === record.familyId);
            const project = mockProjects.find(p => p.id === record.projectId);
            const isCompleted = record.status === 'rehabilitated' || record.status === 'resettled';
            const isResettlement = record.type === 'resettlement';

            return (
              <div key={record.id} className="p-6 hover:bg-white/[0.02] transition-colors group flex flex-col lg:flex-row gap-6">
                
                {/* Info Column */}
                <div className="lg:w-1/3 space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-lg font-medium text-white font-secondary">{family?.headOfFamily || 'Unknown Family'}</h3>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border
                        ${isResettlement ? 'bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]' : 'bg-[#5DFBC1]/10 border-[#5DFBC1]/30 text-[#5DFBC1]'}
                      `}>
                        {record.type}
                      </span>
                    </div>
                    <p className="text-xs text-white/40 font-mono">ID: {record.familyId} • {project?.name || record.projectId}</p>
                  </div>
                  
                  <div className="flex items-center gap-4 text-sm text-white/60 font-secondary">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-white/30" />
                      <span>Start: {formatDate(record.startDate)}</span>
                    </div>
                    {record.completionDate && (
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#ABFF02]/50" />
                        <span>Done: {formatDate(record.completionDate)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Column */}
                <div className="lg:w-2/3 bg-black/20 rounded-lg p-4 border border-white/5">
                  <div className="flex flex-col md:flex-row gap-6">
                    <div className="flex-1 space-y-3">
                      <div>
                        <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1.5">R&R Plan Description</h4>
                        <p className="text-sm text-white/80 font-secondary leading-relaxed">
                          {record.description}
                        </p>
                      </div>
                      <div>
                        <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">Entitlements & Benefits</h4>
                        <div className="flex flex-wrap gap-2">
                          {record.benefits.map((benefit, idx) => (
                            <span key={idx} className="bg-white/5 border border-white/10 text-white/70 px-2.5 py-1 rounded-md text-xs font-secondary flex items-center gap-1.5">
                              <span className={`w-1 h-1 rounded-full ${isResettlement ? 'bg-[#ABFF02]' : 'bg-[#5DFBC1]'}`} />
                              {benefit}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex flex-col justify-between items-end border-l border-white/5 pl-6">
                      <div className="text-right">
                        <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">Current Status</h4>
                        <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono uppercase tracking-wider border
                          ${isCompleted 
                            ? 'bg-[#ABFF02]/10 border-[#ABFF02]/20 text-[#ABFF02]' 
                            : 'bg-white/5 border-white/10 text-white/60'}
                        `}>
                          {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />} 
                          {record.status.replace('-', ' ')}
                        </span>
                      </div>
                      
                      <button onClick={() => setSelectedRR(record)} className="text-xs text-[#ABFF02] opacity-0 group-hover:opacity-100 transition-opacity hover:underline font-secondary flex items-center gap-1 mt-4">
                        View Full Dossier <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

              </div>
            );
          })}
          
          {filteredRecords.length === 0 && (
            <div className="p-12 text-center text-white/40 font-secondary text-sm">
              No R&R records found matching your criteria.
            </div>
          )}
        </div>
      </motion.div>

      {/* MODALS OVERLAY */}
      <AnimatePresence>
        {selectedRR && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedRR(null)} />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between p-6 border-b border-white/5 bg-black/20">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-semibold text-white">R&R Plan Execution</h2>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border
                        ${selectedRR.type === 'resettlement' ? 'bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]' : 'bg-[#5DFBC1]/10 border-[#5DFBC1]/30 text-[#5DFBC1]'}
                      `}>
                        {selectedRR.type}
                    </span>
                  </div>
                  <p className="text-sm text-white/50 mt-1 font-mono">Record ID: {selectedRR.id} • {mockProjects.find(p => p.id === selectedRR.projectId)?.name}</p>
                </div>
                <button onClick={() => setSelectedRR(null)} className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-6">
                
                {/* Beneficiary Header */}
                <div className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-white">{mockFamilies.find(f => f.id === selectedRR.familyId)?.headOfFamily}</h3>
                      <p className="text-xs text-white/50 font-mono">Fam ID: {selectedRR.familyId}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Plan Status</p>
                    <p className={`text-sm font-mono mt-0.5 ${['rehabilitated', 'resettled'].includes(selectedRR.status) ? 'text-[#ABFF02]' : 'text-white'}`}>
                      {selectedRR.status.toUpperCase().replace('-', ' ')}
                    </p>
                  </div>
                </div>

                {/* Description & Benefits */}
                <div className="space-y-4">
                  <div>
                    <h3 className="text-[10px] font-mono text-white/40 uppercase tracking-widest flex items-center gap-2 mb-2">
                      <FileText className="w-3.5 h-3.5" /> Approved Resolution
                    </h3>
                    <div className="bg-black/40 border border-white/10 rounded-lg p-4 text-sm text-white/80 font-secondary leading-relaxed">
                      {selectedRR.description}
                    </div>
                  </div>
                  
                  <div>
                    <h3 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">Entitlements Delivered</h3>
                    <div className="flex flex-col gap-2">
                      {selectedRR.benefits.map((benefit: string, idx: number) => (
                        <div key={idx} className="flex items-center justify-between p-3 bg-white/[0.02] border border-white/5 rounded-lg">
                          <span className="text-sm text-white/90 font-secondary">{benefit}</span>
                          <CheckCircle2 className="w-4 h-4 text-[#ABFF02]" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Timeline */}
                <div className="bg-black/40 border border-white/10 rounded-xl p-5">
                  <h3 className="text-sm font-medium text-white mb-4">Tracking Timeline</h3>
                  <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px before:h-full before:w-0.5 before:bg-white/10">
                    <div className="relative flex items-center gap-4">
                      <div className="w-4 h-4 rounded-full border-2 border-white/40 bg-[#0a1414] shrink-0 z-10" />
                      <div>
                        <p className="text-sm text-white/80 font-medium">Plan Initiated</p>
                        <p className="text-xs text-white/40 font-mono mt-0.5">Start: {new Date(selectedRR.startDate).toLocaleDateString()}</p>
                      </div>
                    </div>
                    
                    <div className="relative flex items-center gap-4">
                      <div className={`w-4 h-4 rounded-full border-2 ${selectedRR.status !== 'plan-prepared' ? 'border-[#5DFBC1] bg-[#0a1414]' : 'border-white/20 bg-[#0a1414]'} shrink-0 z-10`} />
                      <div>
                        <p className={`text-sm font-medium ${selectedRR.status !== 'plan-prepared' ? 'text-white' : 'text-white/40'}`}>Benefits Allocated</p>
                        {selectedRR.status !== 'plan-prepared' && <p className="text-xs text-white/40 font-mono mt-0.5">Resources locked</p>}
                      </div>
                    </div>

                    <div className="relative flex items-center gap-4">
                      <div className={`w-4 h-4 rounded-full border-2 ${['rehabilitated', 'resettled'].includes(selectedRR.status) ? 'border-[#ABFF02] bg-[#ABFF02]' : 'border-white/20 bg-[#0a1414]'} shrink-0 z-10`} />
                      <div>
                        <p className={`text-sm font-medium ${['rehabilitated', 'resettled'].includes(selectedRR.status) ? 'text-[#ABFF02]' : 'text-white/40'}`}>Plan Completed</p>
                        {['rehabilitated', 'resettled'].includes(selectedRR.status) && selectedRR.completionDate && (
                          <p className="text-xs text-white/40 font-mono mt-0.5">Done: {new Date(selectedRR.completionDate).toLocaleDateString()}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

              </div>
              
              <div className="p-4 border-t border-white/5 bg-black/20 flex justify-end gap-3">
                <button onClick={() => setSelectedRR(null)} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors">Close</button>
                {!['rehabilitated', 'resettled'].includes(selectedRR.status) && (
                   <button className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-medium rounded-lg text-sm transition-colors">Mark as Completed</button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

