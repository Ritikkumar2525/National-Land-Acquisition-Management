"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, Upload, Search, Filter, Eye, Download, Brain, X, MoreVertical } from "lucide-react";
import { mockDocuments } from "@/lib/mock-data";
import { formatNumber } from "@/lib/utils";

export default function DocumentsPage() {
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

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
                      <button className="p-2 hover:bg-white/10 text-white/60 hover:text-white rounded-lg transition-colors">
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
      </AnimatePresence>
    </div>
  );
}
