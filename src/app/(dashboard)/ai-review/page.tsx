"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ThumbsUp,
  Activity,
  Loader2,
  ExternalLink,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";

interface AIRunStepDto {
  order: number;
  key: string;
  status: "pending" | "running" | "completed" | "failed";
  durationMs: number | null;
}

interface AIFindingDto {
  id: string;
  code: string;
  type: string;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  description: string;
  evidence: {
    documentName?: string;
    page?: number;
    field?: string;
    value?: unknown;
    sourceText?: string;
    confidence?: number;
    comparedValue?: unknown;
    comparedSource?: string;
  };
  recommendation: string;
  status: "open" | "resolved" | "dismissed";
  resolutionAction: string | null;
  resolutionNote: string | null;
}

interface AIRunDetailDto {
  id: string;
  code: string;
  documentId: string;
  documentName: string;
  projectId: string;
  projectName: string;
  status: string;
  currentStep: string;
  progress: number;
  classification: string | null;
  confidence: number;
  pagesProcessed: number;
  rulesRun: number;
  processingTimeMs: number | null;
  modelUsed: string | null;
  extractedFields: Record<string, unknown>;
  agentSummary: string | null;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  steps: AIRunStepDto[];
  findings: AIFindingDto[];
}

interface AIRunSummaryItem {
  id: string;
  code: string;
  documentName: string;
  projectName: string;
  status: string;
  openFindingsCount: number;
}

const STEP_LABELS: Record<string, string> = {
  upload: "Upload",
  parse: "Parse",
  classify: "Classify",
  extract: "Extract",
  self_check: "Self-check",
  investigate: "Investigate",
  compare: "Compare",
  findings: "Findings",
  review: "Review",
};

const ACTIVE_STATUSES = new Set([
  "queued",
  "parsing",
  "classifying",
  "extracting",
  "validating",
  "investigating",
  "comparing",
]);

export default function AIReviewPage() {
  const [runsList, setRunsList] = useState<AIRunSummaryItem[]>([]);
  const [selectedRunId, setSelectedRunId] = useState<string>("latest");
  const [run, setRun] = useState<AIRunDetailDto | null>(null);
  const [activeTab, setActiveTab] = useState<"findings" | "extracted">("findings");
  const [loading, setLoading] = useState(true);
  const [busyFindingId, setBusyFindingId] = useState<string | null>(null);
  const [approvingAll, setApprovingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const qp = new URLSearchParams(window.location.search).get("runId");
    if (qp) setSelectedRunId(qp);
  }, []);

  const loadRunsIndex = useCallback(async () => {
    try {
      const res = await apiFetch<{ runs: AIRunSummaryItem[] }>("/api/ai/runs");
      setRunsList(res.runs);
    } catch {
      // Optional sidebar run switcher failure should not break primary run view
    }
  }, []);

  const loadRunDetail = useCallback(async (targetId: string) => {
    try {
      const res = await apiFetch<{ run: AIRunDetailDto }>(`/api/ai/runs/${targetId}`);
      setRun(res.run);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load AI evaluation run");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRunsIndex();
    void loadRunDetail(selectedRunId);
  }, [selectedRunId, loadRunsIndex, loadRunDetail]);

  // Poll automatically while a run is actively executing in Python ai-service
  useEffect(() => {
    if (!run || !ACTIVE_STATUSES.has(run.status)) return;
    const timer = setInterval(() => {
      void loadRunDetail(run.id);
      void loadRunsIndex();
    }, 1200);
    return () => clearInterval(timer);
  }, [run, loadRunDetail, loadRunsIndex]);

  const handleResolveFinding = async (
    findingId: string,
    action: "accept_system" | "override_with_doc" | "dismiss"
  ) => {
    setBusyFindingId(findingId);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/ai/findings/${findingId}/resolve`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      await loadRunDetail(run?.id || selectedRunId);
      await loadRunsIndex();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to resolve finding");
    } finally {
      setBusyFindingId(null);
    }
  };

  const handleApproveAll = async () => {
    if (!run) return;
    setApprovingAll(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/ai/runs/${run.id}/approve-all`, {
        method: "POST",
      });
      await loadRunDetail(run.id);
      await loadRunsIndex();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to approve findings");
    } finally {
      setApprovingAll(false);
    }
  };

  const openFindingsCount = run ? run.findings.filter((f) => f.status === "open").length : 0;
  const isRunning = Boolean(run && ACTIVE_STATUSES.has(run.status));

  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.08 } },
  };
  const itemVars = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  };

  if (loading && !run) {
    return (
      <div className="h-[calc(100vh-80px)] flex items-center justify-center text-white/60 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#ABFF02]" />
        Loading AI evaluation console...
      </div>
    );
  }

  return (
    <motion.div
      className="h-[calc(100vh-80px)] overflow-hidden flex flex-col text-white pb-6"
      variants={containerVars}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.header
        variants={itemVars}
        className="shrink-0 pb-5 border-b border-white/5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-[#FB6B3C]/10 border border-[#FB6B3C]/30 text-[#FB6B3C] rounded-xl flex items-center justify-center shadow-[0_0_15px_rgba(251,107,60,0.15)]">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h1 className="text-2xl font-medium font-secondary tracking-wide">Agentic Evaluation</h1>
              {isRunning ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" /> {run?.status} ({run?.progress}%)
                </span>
              ) : openFindingsCount > 0 ? (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-[#FB6B3C]/20 text-[#FB6B3C] border border-[#FB6B3C]/30">
                  Action Required ({openFindingsCount} Open)
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider bg-[#5DFBC1]/20 text-[#5DFBC1] border border-[#5DFBC1]/30">
                  All Findings Verified
                </span>
              )}
            </div>
            <p className="text-sm text-white/50 font-secondary flex items-center gap-2 flex-wrap">
              <FileText className="w-3.5 h-3.5" />
              {run?.documentName || "No AI Runs Found"} <span className="text-white/30">•</span>{" "}
              {run?.projectName || "—"}
              {run?.modelUsed && (
                <>
                  <span className="text-white/30">•</span>
                  <span className="text-xs font-mono text-[#5DFBC1]">{run.modelUsed}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {runsList.length > 0 && (
            <select
              value={run?.id || selectedRunId}
              onChange={(e) => setSelectedRunId(e.target.value)}
              className="px-3 py-2 bg-black/50 border border-white/10 rounded-lg text-xs text-white font-mono max-w-[260px]"
            >
              {runsList.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} — {item.documentName} ({item.openFindingsCount} open)
                </option>
              ))}
            </select>
          )}
          {run && (
            <a
              href={`/api/documents/${run.documentId}/download?disposition=inline`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 bg-white/5 border border-white/10 text-white rounded-lg hover:bg-white/10 transition-colors font-medium text-sm font-secondary flex items-center gap-2"
            >
              View Source Document <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          <button
            disabled={!run || openFindingsCount === 0 || approvingAll}
            onClick={() => void handleApproveAll()}
            className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors font-semibold text-sm shadow-[0_0_15px_rgba(171,255,2,0.1)] flex items-center gap-2 font-secondary disabled:opacity-40"
          >
            {approvingAll ? <Loader2 className="w-4 h-4 animate-spin" /> : <ThumbsUp className="w-4 h-4" />}
            Approve All Findings
          </button>
        </div>
      </motion.header>

      {errorMsg && (
        <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 text-xs flex justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline ml-4">Dismiss</button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row gap-6 pt-5">
        {/* Left Column - 9-Step Pipeline & Metrics */}
        <motion.div variants={itemVars} className="w-full lg:w-[30%] flex flex-col gap-5 overflow-y-auto pr-2 custom-scrollbar">
          <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5">
            <h3 className="text-sm font-mono text-white/50 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#ABFF02]" /> Execution Pipeline
            </h3>
            <div className="space-y-3.5 relative before:absolute before:inset-y-2 before:left-[11px] before:w-[1px] before:bg-white/10">
              {(run?.steps || []).map((step) => {
                const isCompleted = step.status === "completed";
                const isCurrent = step.status === "running";
                const isFailed = step.status === "failed";
                return (
                  <div key={step.key} className="flex items-center justify-between gap-3 relative z-10">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center border text-xs ${
                          isCompleted
                            ? "bg-[#5DFBC1]/20 border-[#5DFBC1]/50 text-[#5DFBC1]"
                            : isCurrent
                              ? "bg-[#FB6B3C]/20 border-[#FB6B3C] text-[#FB6B3C] shadow-[0_0_10px_rgba(251,107,60,0.3)]"
                              : isFailed
                                ? "bg-red-500/20 border-red-500 text-red-400"
                                : "bg-black border-white/20 text-white/30"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : isFailed ? (
                          <XCircle className="w-3.5 h-3.5" />
                        ) : (
                          step.order
                        )}
                      </div>
                      <span
                        className={`text-xs font-mono uppercase tracking-wider ${
                          isCurrent ? "text-white" : isCompleted ? "text-white/70" : "text-white/35"
                        }`}
                      >
                        {STEP_LABELS[step.key] || step.key}
                      </span>
                    </div>
                    {step.durationMs !== null && (
                      <span className="text-[10px] font-mono text-white/30">{step.durationMs}ms</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 grid grid-cols-2 gap-4">
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Confidence</p>
              <p className="text-xl font-secondary font-medium text-[#5DFBC1]">
                {run ? `${(run.confidence * 100).toFixed(0)}%` : "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Proc. Time</p>
              <p className="text-xl font-secondary font-medium text-white">
                {run?.processingTimeMs ? `${run.processingTimeMs}ms` : isRunning ? "Running..." : "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Entities</p>
              <p className="text-xl font-secondary font-medium text-white">
                {Object.keys(run?.extractedFields || {}).length}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Rules Run</p>
              <p className="text-xl font-secondary font-medium text-white">{run?.rulesRun || 42}</p>
            </div>
          </div>
        </motion.div>

        {/* Right Column - Findings & Raw Extraction */}
        <motion.div variants={itemVars} className="flex-1 flex flex-col bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden">
          <div className="flex border-b border-white/10 px-2 bg-black/20">
            <button
              onClick={() => setActiveTab("findings")}
              className={`px-6 py-4 text-sm font-secondary font-medium border-b-2 transition-colors flex items-center gap-2 ${
                activeTab === "findings" ? "border-[#ABFF02] text-[#ABFF02]" : "border-transparent text-white/50 hover:text-white"
              }`}
            >
              Identified Discrepancies
              <span className="bg-[#FB6B3C] text-black text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {run?.findings.length || 0}
              </span>
            </button>
            <button
              onClick={() => setActiveTab("extracted")}
              className={`px-6 py-4 text-sm font-secondary font-medium border-b-2 transition-colors ${
                activeTab === "extracted" ? "border-[#ABFF02] text-[#ABFF02]" : "border-transparent text-white/50 hover:text-white"
              }`}
            >
              Raw Extraction
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            <AnimatePresence mode="wait">
              {activeTab === "findings" ? (
                <motion.div
                  key="findings"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="space-y-5"
                >
                  {run?.errorMessage && (
                    <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-200">
                      Run Error: {run.errorMessage}
                    </div>
                  )}

                  {run?.findings.map((finding) => {
                    const isOpen = finding.status === "open";
                    const isBusy = busyFindingId === finding.id;
                    return (
                      <div
                        key={finding.id}
                        className="bg-white/5 border border-white/10 rounded-lg p-5 hover:border-white/20 transition-all"
                      >
                        <div className="flex items-start justify-between mb-3 gap-4">
                          <div className="flex gap-3">
                            <div
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                finding.severity === "high" || finding.severity === "critical"
                                  ? "bg-[#FB6B3C] shadow-[0_0_10px_rgba(251,107,60,0.5)]"
                                  : "bg-[#ABFF02]"
                              }`}
                            />
                            <div>
                              <h4 className="text-lg font-medium text-white font-secondary mb-0.5">{finding.title}</h4>
                              <span className="text-[10px] font-mono uppercase tracking-widest text-white/40">
                                {finding.code} • Rule: {finding.type}
                                {finding.evidence?.page ? ` • Page ${finding.evidence.page}` : ""}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-1 rounded text-[10px] font-mono uppercase tracking-wider border ${
                                finding.severity === "high" || finding.severity === "critical"
                                  ? "bg-[#FB6B3C]/10 border-[#FB6B3C]/30 text-[#FB6B3C]"
                                  : "bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]"
                              }`}
                            >
                              {finding.severity} Risk
                            </span>
                            {!isOpen && (
                              <span className="px-2 py-1 rounded text-[10px] font-mono uppercase tracking-wider bg-[#5DFBC1]/15 border border-[#5DFBC1]/30 text-[#5DFBC1]">
                                {finding.status}
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-sm text-white/75 mb-4 font-secondary leading-relaxed">{finding.description}</p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 p-4 rounded-lg bg-black/30 border border-white/5">
                          <div>
                            <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">
                              {finding.evidence?.comparedSource || "System Value"}
                            </p>
                            <p className="text-sm font-medium text-[#5DFBC1] break-all">
                              {String(finding.evidence?.comparedValue ?? "N/A")}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">
                              Extracted Document Value
                            </p>
                            <p className="text-sm font-medium text-[#FB6B3C] break-all">
                              {String(finding.evidence?.value ?? "N/A")}
                            </p>
                          </div>
                          {finding.evidence?.sourceText && (
                            <div className="sm:col-span-2 pt-2 border-t border-white/5 text-xs text-white/50 italic font-mono">
                              &ldquo;{finding.evidence.sourceText}&rdquo;
                            </div>
                          )}
                        </div>

                        {isOpen ? (
                          <div className="flex items-center gap-3 pt-3 border-t border-white/10 flex-wrap">
                            <button
                              disabled={isBusy}
                              onClick={() => void handleResolveFinding(finding.id, "accept_system")}
                              className="flex items-center gap-2 text-xs text-[#ABFF02] hover:text-white transition-colors bg-[#ABFF02]/5 hover:bg-[#ABFF02]/15 px-3 py-1.5 rounded border border-[#ABFF02]/25 disabled:opacity-50"
                            >
                              {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                              Accept System Value
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => void handleResolveFinding(finding.id, "override_with_doc")}
                              className="flex items-center gap-2 text-xs text-[#FB6B3C] hover:text-white transition-colors bg-[#FB6B3C]/5 hover:bg-[#FB6B3C]/15 px-3 py-1.5 rounded border border-[#FB6B3C]/25 disabled:opacity-50"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" /> Override with Doc Value
                            </button>
                            <button
                              disabled={isBusy}
                              onClick={() => void handleResolveFinding(finding.id, "dismiss")}
                              className="ml-auto text-xs text-white/50 hover:text-white transition-colors font-secondary disabled:opacity-50"
                            >
                              Dismiss Finding
                            </button>
                          </div>
                        ) : (
                          <div className="pt-3 border-t border-white/10 text-xs text-white/50 font-secondary flex items-center justify-between">
                            <span>Resolution: {finding.resolutionNote || finding.resolutionAction}</span>
                            <span className="font-mono text-[10px] text-[#5DFBC1] uppercase">{finding.resolutionAction}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {run && run.findings.length === 0 && (
                    <div className="p-10 text-center border border-dashed border-white/10 rounded-xl">
                      <CheckCircle2 className="w-8 h-8 text-[#5DFBC1] mx-auto mb-2" />
                      <p className="text-sm text-white/80 font-secondary">
                        Zero discrepancies detected across {run.rulesRun} audit rules.
                      </p>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="extracted"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-black/50 border border-white/10 rounded-lg p-6 font-mono text-xs text-white/75 whitespace-pre-wrap"
                >
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
                    <span className="text-[#ABFF02]">{run?.documentName}</span>
                    <span className="text-white/40">{run?.code}</span>
                  </div>
                  {JSON.stringify(run, null, 2)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
