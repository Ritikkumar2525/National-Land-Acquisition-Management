"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, FileText, Upload, Search, Filter, Eye, Download, Brain, X, MoreVertical, AlertTriangle, CheckCircle2, Activity, FileCheck } from "lucide-react";
import { mockDocuments } from "@/lib/mock-data";
import { formatNumber } from "@/lib/utils";

export default function DocumentsPage() {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDocument, setSelectedDocument] = useState<any>(null);

  const filteredDocs = mockDocuments.filter(doc => 
    doc.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doc.project.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 text-white pb-12 h-[calc(100vh-80px)] overflow-y-auto custom-scrollbar pr-2">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-full mb-4">
            <FileText className="w-4 h-4 text-white/70" />
            <span className="text-xs font-mono text-white/70 uppercase tracking-wider">
              Document Vault
            </span>
          </div>
          <h1 className="text-3xl font-semibold text-white tracking-tight font-secondary">Verified Records</h1>
          <p className="text-white/50 mt-1 text-sm">Secure storage and agentic processing for all land acquisition documents.</p>
        </div>
        <button
          onClick={() => setIsUploadOpen(true)}
          className="flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-5 py-2.5 rounded-lg transition-colors font-medium text-sm shadow-[0_0_15px_rgba(171,255,2,0.1)]"
        >
          <Upload className="w-4 h-4" />
          Upload Document
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-lg">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search documents by name, type, or project..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:ring-1 focus:ring-[#ABFF02]/50 focus:border-[#ABFF02]/50 outline-none transition-all font-secondary"
          />
        </div>
        <div className="flex gap-2">
          <select className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer appearance-none font-secondary">
            <option value="" className="bg-[#052424]">All Categories</option>
            <option value="legal" className="bg-[#052424]">Legal</option>
            <option value="technical" className="bg-[#052424]">Technical</option>
            <option value="financial" className="bg-[#052424]">Financial</option>
          </select>
          <button className="flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/10 py-2 px-3 rounded-lg text-sm text-white transition-colors">
            <Filter className="w-4 h-4 text-white/70" />
          </button>
        </div>
      </div>

      {/* Document List */}
      <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-white/5 text-[10px] font-mono uppercase tracking-wider text-white/40">
                <th className="p-4 font-medium">Document Name</th>
                <th className="p-4 font-medium hidden md:table-cell">Project</th>
                <th className="p-4 font-medium hidden sm:table-cell">Type & Size</th>
                <th className="p-4 font-medium">AI Status</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredDocs.map((doc, idx) => (
                <tr key={idx} className="hover:bg-white/5 transition-colors group">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-[#ABFF02]">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white font-secondary group-hover:text-[#ABFF02] transition-colors">{doc.name}</p>
                        <p className="text-xs text-white/40 mt-0.5">{doc.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 hidden md:table-cell text-sm text-white/60 font-secondary">
                    {doc.project}
                  </td>
                  <td className="p-4 hidden sm:table-cell">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-1 bg-white/5 border border-white/10 rounded text-[10px] font-mono text-white/60 uppercase">
                        {doc.type}
                      </span>
                      <span className="text-xs text-white/40">{formatNumber(doc.size / 1024 / 1024)} MB</span>
                    </div>
                  </td>
                  <td className="p-4">
                    {doc.aiProcessed ? (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5DFBC1]/10 border border-[#5DFBC1]/30 text-[#5DFBC1] text-[10px] font-mono uppercase tracking-wider">
                        <Brain className="w-3 h-3" />
                        Processed
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FB6B3C]/10 border border-[#FB6B3C]/30 text-[#FB6B3C] text-[10px] font-mono uppercase tracking-wider">
                        <Brain className="w-3 h-3" />
                        Pending
                      </div>
                    )}
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setSelectedDocument(doc)} className="p-2 hover:bg-white/10 text-white/60 hover:text-white rounded-lg transition-colors">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button className="p-2 hover:bg-white/10 text-white/60 hover:text-[#ABFF02] rounded-lg transition-colors">
                        <Download className="w-4 h-4" />
                      </button>
                      <button className="p-2 hover:bg-white/10 text-white/60 hover:text-white rounded-lg transition-colors">
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredDocs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-white/40 font-secondary">
                    No documents found matching "{searchTerm}"
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Modal (stub) */}
      <AnimatePresence>
        {isUploadOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#052424]/80 backdrop-blur-sm"
              onClick={() => setIsUploadOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-black/60 backdrop-blur-xl border border-white/10 rounded-2xl p-6 shadow-2xl"
            >
              <button 
                onClick={() => setIsUploadOpen(false)}
                className="absolute top-4 right-4 p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              
              <h2 className="text-xl font-medium text-white mb-2 font-secondary">Upload Document</h2>
              <p className="text-sm text-white/50 mb-6">Supported formats: PDF, DOCX, JPG, PNG (Max 50MB)</p>
              
              <div className="border-2 border-dashed border-white/20 rounded-xl p-12 flex flex-col items-center justify-center text-center hover:bg-white/5 hover:border-[#ABFF02]/50 transition-colors cursor-pointer group">
                <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mb-4 group-hover:bg-[#ABFF02]/10 group-hover:text-[#ABFF02] transition-colors text-white/40">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-white mb-1">Drag and drop your file here</p>
                <p className="text-xs text-white/40 font-mono">or click to browse</p>
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button 
                  onClick={() => setIsUploadOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button className="px-4 py-2 text-sm font-medium bg-[#ABFF02] text-black hover:bg-[#bbf041] rounded-lg transition-colors shadow-[0_0_15px_rgba(171,255,2,0.1)]">
                  Begin Processing
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Document Viewer Modal */}
        {selectedDocument && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#052424]/90 backdrop-blur-md"
              onClick={() => setSelectedDocument(null)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-6xl h-[90vh] bg-black border border-white/10 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden"
            >
              {/* Left Side - PDF Viewer Mock */}
              <div className="flex-1 bg-[#1a1a1a] flex flex-col relative border-r border-white/10">
                <div className="p-4 border-b border-white/10 bg-black/50 flex justify-between items-center z-10">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white/5 rounded text-white/60"><FileText className="w-4 h-4" /></div>
                    <div>
                      <h3 className="text-sm font-medium text-white truncate max-w-[200px] sm:max-w-xs">{selectedDocument.name}</h3>
                      <p className="text-[10px] text-white/40 font-mono mt-0.5">{selectedDocument.id} • {(selectedDocument.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="p-2 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white rounded transition-colors"><Download className="w-4 h-4" /></button>
                  </div>
                </div>
                
                <div className="flex-1 p-8 overflow-y-auto custom-scrollbar relative flex justify-center">
                  {/* Fake PDF Page */}
                  <div className="w-full max-w-xl aspect-[1/1.4] bg-white rounded shadow-2xl p-12 text-black/80 font-serif relative">
                    <div className="absolute inset-0 flex items-center justify-center opacity-[0.02] pointer-events-none">
                      <ShieldCheck className="w-96 h-96" />
                    </div>
                    <h2 className="text-2xl font-bold text-center mb-8 border-b-2 border-black/10 pb-4">OFFICIAL LAND ACQUISITION DOCUMENT</h2>
                    <p className="text-sm mb-4 leading-relaxed font-bold">PROJECT: <span className="font-normal">{selectedDocument.project}</span></p>
                    <p className="text-sm mb-8 leading-relaxed font-bold">TYPE: <span className="font-normal">{selectedDocument.type.replace('_', ' ')}</span></p>
                    
                    <div className="space-y-4 text-justify">
                      <p className="text-sm leading-relaxed text-black/70">
                        This document serves as the official record pertaining to the acquisition and verification of land parcels associated with the aforementioned project. All details contained herein have been submitted to the National Land Acquisition Management System (NLAMS) for processing.
                      </p>
                      <div className="h-4" />
                      <div className="w-full h-3 bg-black/10 rounded-full" />
                      <div className="w-[90%] h-3 bg-black/10 rounded-full" />
                      <div className="w-[95%] h-3 bg-black/10 rounded-full" />
                      <div className="w-[80%] h-3 bg-black/10 rounded-full" />
                      <div className="h-4" />
                      <div className="w-full h-3 bg-black/10 rounded-full" />
                      <div className="w-[85%] h-3 bg-black/10 rounded-full" />
                      <div className="w-[90%] h-3 bg-black/10 rounded-full" />
                    </div>

                    <div className="absolute bottom-12 right-12 text-center">
                       <div className="w-32 h-px bg-black/30 mb-2" />
                       <span className="text-[10px] uppercase font-bold tracking-widest text-black/50">Authorized Signature</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Side - AI Analysis Panel */}
              <div className="w-full md:w-96 bg-[#0a1414] flex flex-col shrink-0">
                <div className="p-4 border-b border-white/10 flex items-center justify-between">
                  <h3 className="text-sm font-medium text-white flex items-center gap-2">
                    <Brain className="w-4 h-4 text-[#FB6B3C]" />
                    Agentic AI Audit
                  </h3>
                  <button onClick={() => setSelectedDocument(null)} className="p-1.5 text-white/40 hover:text-white rounded bg-white/5 hover:bg-white/10 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                  
                  {/* Processing Status Card */}
                  <div className="bg-black/40 border border-white/5 rounded-xl p-4 relative overflow-hidden">
                    {selectedDocument.aiProcessed ? (
                      <>
                        <div className="absolute top-0 right-0 p-3 opacity-10"><CheckCircle2 className="w-12 h-12 text-[#5DFBC1]" /></div>
                        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Audit Status</p>
                        <p className="text-lg text-[#5DFBC1] font-medium font-secondary">Analysis Complete</p>
                        <p className="text-xs text-white/50 mt-1">Information extracted and cross-referenced with GIS database.</p>
                      </>
                    ) : (
                      <>
                        <div className="absolute top-0 right-0 p-3 opacity-10"><Activity className="w-12 h-12 text-[#FB6B3C]" /></div>
                        <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Audit Status</p>
                        <p className="text-lg text-[#FB6B3C] font-medium font-secondary flex items-center gap-2">
                          Pending Audit <span className="flex h-2 w-2 relative"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FB6B3C] opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-[#FB6B3C]"></span></span>
                        </p>
                        <p className="text-xs text-white/50 mt-1">Awaiting autonomous agent verification queue.</p>
                      </>
                    )}
                  </div>

                  {/* Metadata Extracted */}
                  <div>
                     <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-3 flex items-center gap-1.5"><FileCheck className="w-3 h-3"/> Extracted Metadata</h4>
                     <div className="space-y-2">
                       <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                         <span className="text-xs text-white/50">Doc Type</span>
                         <span className="text-xs font-mono text-[#ABFF02] bg-[#ABFF02]/10 px-1.5 py-0.5 rounded">{selectedDocument.type}</span>
                       </div>
                       <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                         <span className="text-xs text-white/50">Confidence</span>
                         <span className="text-xs font-mono text-white">{selectedDocument.aiProcessed ? '98.5%' : '—'}</span>
                       </div>
                       <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                         <span className="text-xs text-white/50">Project Association</span>
                         <span className="text-xs text-white font-secondary truncate max-w-[120px] text-right">{selectedDocument.project}</span>
                       </div>
                     </div>
                  </div>

                  {/* Findings */}
                  <div>
                    <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-3 flex items-center gap-1.5"><AlertTriangle className="w-3 h-3"/> AI Findings</h4>
                    {selectedDocument.aiProcessed ? (
                      <div className="space-y-3">
                         <div className="p-3 bg-[#3b82f6]/10 border border-[#3b82f6]/20 rounded-lg">
                           <p className="text-xs text-[#3b82f6] font-medium mb-1">Owner Name Verified</p>
                           <p className="text-[10px] text-[#3b82f6]/70 leading-relaxed">Name in document perfectly matches the central registry for the associated parcel.</p>
                         </div>
                         <div className="p-3 bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 rounded-lg">
                           <p className="text-xs text-[#FB6B3C] font-medium mb-1">Area Mismatch Detected</p>
                           <p className="text-[10px] text-[#FB6B3C]/70 leading-relaxed">Document claims 5.2 acres, but GIS spatial calculation indicates 4.9 acres. Manual review recommended.</p>
                         </div>
                      </div>
                    ) : (
                      <div className="p-6 text-center border border-dashed border-white/10 rounded-lg">
                        <Activity className="w-6 h-6 text-white/20 mx-auto mb-2" />
                        <p className="text-xs text-white/40">Audit has not run yet. Run the AI pipeline to extract findings and cross-verify with GIS data.</p>
                      </div>
                    )}
                  </div>

                </div>
                
                {/* Actions */}
                <div className="p-4 border-t border-white/10 bg-black/20">
                   {!selectedDocument.aiProcessed ? (
                     <button className="w-full py-2.5 bg-[#FB6B3C] hover:bg-[#ff7a4f] text-white font-medium rounded-lg text-sm transition-colors shadow-[0_0_15px_rgba(251,107,60,0.2)]">
                       Run AI Audit Pipeline
                     </button>
                   ) : (
                     <button className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-white font-medium rounded-lg text-sm transition-colors border border-white/10">
                       Override AI Findings
                     </button>
                   )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
