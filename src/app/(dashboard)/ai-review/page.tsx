"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Brain, CheckCircle2, AlertTriangle, FileText, 
  ThumbsUp, ChevronRight, Activity
} from "lucide-react";
import { mockAIRun } from "@/lib/mock-data";

const STEPS = [
  "Upload", "Parse", "Classify", "Extract", "Self-check", 
  "Investigate", "Compare", "Findings", "Review"
];

export default function AIReviewPage() {
  const { status, findings, confidence, startedAt, completedAt, extractedFields } = mockAIRun;
  const [activeTab, setActiveTab] = useState('findings');

  // Calculate processing time from mock dates
  const processingTimeMs = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  
  // Extract document name and project name from findings/extractedFields for display
  const documentName = findings[0]?.evidence?.documentName || "Unknown_Document.pdf";
  const projectName = extractedFields?.projectName || "Unknown Project";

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
      className="h-[calc(100vh-80px)] overflow-hidden flex flex-col text-white pb-6"
      variants={containerVars}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.header variants={itemVars} className="shrink-0 pb-6 border-b border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-[#FB6B3C]/10 border border-[#FB6B3C]/30 text-[#FB6B3C] rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(251,107,60,0.15)]">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-2xl font-medium font-secondary tracking-wide">Agentic Evaluation</h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-[#FB6B3C]/20 text-[#FB6B3C] border border-[#FB6B3C]/30">
                Action Required
              </span>
            </div>
            <p className="text-sm text-white/50 font-secondary flex items-center gap-2">
              <FileText className="w-3.5 h-3.5" />
              {documentName} <span className="text-white/30">•</span> {projectName}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 bg-white/5 border border-white/10 text-white rounded-lg hover:bg-white/10 transition-colors font-medium text-sm font-secondary">
            View Source Document
          </button>
          <button className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors font-semibold text-sm shadow-[0_0_15px_rgba(171,255,2,0.1)] flex items-center gap-2 font-secondary">
            Approve All Findings
            <ThumbsUp className="w-4 h-4" />
          </button>
        </div>
      </motion.header>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row gap-6 pt-6">
        
        {/* Left Column - Pipeline & Context */}
        <motion.div variants={itemVars} className="w-full lg:w-[30%] flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar">
          
          {/* Status Card */}
          <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5">
            <h3 className="text-sm font-mono text-white/50 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#ABFF02]" /> Execution Pipeline
            </h3>
            <div className="space-y-4 relative before:absolute before:inset-y-2 before:left-[11px] before:w-[1px] before:bg-white/10">
              {STEPS.map((step, idx) => {
                const isCompleted = idx < STEPS.length - 1;
                const isCurrent = idx === STEPS.length - 1;
                
                return (
                  <div key={step} className="flex items-center gap-4 relative z-10">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border text-xs
                      ${isCompleted ? 'bg-[#5DFBC1]/20 border-[#5DFBC1]/50 text-[#5DFBC1]' : 
                        isCurrent ? 'bg-[#FB6B3C]/20 border-[#FB6B3C] text-[#FB6B3C] shadow-[0_0_10px_rgba(251,107,60,0.3)]' : 
                        'bg-black border-white/20 text-white/30'}
                    `}>
                      {isCompleted ? <CheckCircle2 className="w-3.5 h-3.5" /> : (idx + 1)}
                    </div>
                    <span className={`text-sm font-mono uppercase tracking-wider ${isCurrent ? 'text-white' : isCompleted ? 'text-white/60' : 'text-white/30'}`}>
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stats Card */}
          <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Confidence</p>
              <p className="text-xl font-secondary font-medium text-[#5DFBC1]">
                {(confidence * 100).toFixed(0)}%
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Proc. Time</p>
              <p className="text-xl font-secondary font-medium text-white">
                {processingTimeMs}ms
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Entities</p>
              <p className="text-xl font-secondary font-medium text-white">
                {Object.keys(extractedFields || {}).length}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Rules Run</p>
              <p className="text-xl font-secondary font-medium text-white">
                42
              </p>
            </div>
          </div>

        </motion.div>

        {/* Right Column - Discrepancies */}
        <motion.div variants={itemVars} className="flex-1 flex flex-col bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-white/10 px-2 bg-black/20">
            <button 
              onClick={() => setActiveTab('findings')}
              className={`px-6 py-4 text-sm font-secondary font-medium border-b-2 transition-colors flex items-center gap-2
                ${activeTab === 'findings' ? 'border-[#ABFF02] text-[#ABFF02]' : 'border-transparent text-white/50 hover:text-white'}
              `}
            >
              Identified Discrepancies
              <span className="bg-[#FB6B3C] text-black text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {findings.length}
              </span>
            </button>
            <button 
              onClick={() => setActiveTab('extracted')}
              className={`px-6 py-4 text-sm font-secondary font-medium border-b-2 transition-colors
                ${activeTab === 'extracted' ? 'border-[#ABFF02] text-[#ABFF02]' : 'border-transparent text-white/50 hover:text-white'}
              `}
            >
              Raw Extraction
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <AnimatePresence mode="wait">
              {activeTab === 'findings' ? (
                <motion.div 
                  key="findings"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-6"
                >
                  {findings.map((finding) => (
                    <div key={finding.id} className="bg-white/5 border border-white/10 rounded-lg p-5 hover:border-white/20 transition-all">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex gap-3">
                          <div className={`mt-1 w-2 h-2 rounded-full ${finding.severity === 'high' ? 'bg-[#FB6B3C] shadow-[0_0_10px_rgba(251,107,60,0.5)]' : 'bg-[#ABFF02]'}`} />
                          <div>
                            <h4 className="text-lg font-medium text-white font-secondary mb-1">{finding.title}</h4>
                            <span className="text-[10px] font-mono uppercase tracking-widest text-white/40">
                              Rule: {finding.type}
                            </span>
                          </div>
                        </div>
                        <div className={`px-2 py-1 rounded text-[10px] font-mono uppercase tracking-wider border
                          ${finding.severity === 'high' ? 'bg-[#FB6B3C]/10 border-[#FB6B3C]/30 text-[#FB6B3C]' : 'bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]'}
                        `}>
                          {finding.severity} Risk
                        </div>
                      </div>

                      <p className="text-sm text-white/70 mb-5 font-secondary leading-relaxed">
                        {finding.description}
                      </p>

                      <div className="grid grid-cols-2 gap-4 mb-5 p-4 rounded-lg bg-black/30 border border-white/5">
                        <div>
                          <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">{finding.evidence?.comparedSource || 'System Value'}</p>
                          <p className="text-sm font-medium text-[#5DFBC1] break-all">{finding.evidence?.comparedValue || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Extracted Document Value</p>
                          <p className="text-sm font-medium text-[#FB6B3C] break-all">{finding.evidence?.value || 'N/A'}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 pt-4 border-t border-white/10 flex-wrap">
                        <button className="flex items-center gap-2 text-sm text-[#ABFF02] hover:text-white transition-colors bg-[#ABFF02]/5 hover:bg-[#ABFF02]/10 px-3 py-1.5 rounded border border-[#ABFF02]/20">
                          <CheckCircle2 className="w-4 h-4" /> Accept System Value
                        </button>
                        <button className="flex items-center gap-2 text-sm text-[#FB6B3C] hover:text-white transition-colors bg-[#FB6B3C]/5 hover:bg-[#FB6B3C]/10 px-3 py-1.5 rounded border border-[#FB6B3C]/20">
                          <AlertTriangle className="w-4 h-4" /> Override with Doc Value
                        </button>
                        <button className="ml-auto text-sm text-white/50 hover:text-white transition-colors flex items-center gap-1 font-secondary">
                          View details <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </motion.div>
              ) : (
                <motion.div 
                  key="extracted"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-black/50 border border-white/10 rounded-lg p-6 font-mono text-sm text-white/70 whitespace-pre-wrap"
                >
                  <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/10">
                    <span className="text-[#ABFF02]">{documentName}</span>
                    <span className="text-white/40">JSON Payload</span>
                  </div>
                  {JSON.stringify({ mockAIRun }, null, 2)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
}
