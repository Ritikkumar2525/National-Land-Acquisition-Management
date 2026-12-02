"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  IndianRupee,
  Search,
  Filter,
  Download,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ArrowUpRight,
  Wallet,
  Landmark,
  AlertCircle,
  X,
  FileText,
  Loader2,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { groupByProject } from "@/lib/group-by-project";
import { AcquisitionFlowBar } from "@/components/workflow/AcquisitionFlowBar";

interface CompensationItem {
  id: string;
  code: string;
  parcelId: string;
  parcelCode: string;
  plotNo?: string | null;
  surveyNumber: string;
  rrCode?: string | null;
  projectId: string;
  projectCode?: string;
  projectName: string;
  ownerName: string;
  ownerAadharMasked: string | null;
  bankName: string | null;
  accountNumberMasked: string | null;
  ifscCode: string | null;
  baseLandValue: number;
  solatiumAmount: number;
  structuresValue: number;
  assessedAmount: number;
  disbursedAmount: number;
  status: "pending" | "assessed" | "approved" | "disbursed" | "disputed";
  paymentMethod: "DBT" | "Cheque" | "RTGS" | "Escrow";
  utrNumber: string | null;
  assessedAt: string;
  approvedByName: string | null;
  approvedAt: string | null;
  disbursedAt: string | null;
}

interface AvailableParcel {
  id: string;
  code: string;
  plotNo?: string | null;
  projectId: string;
  projectName: string;
  ownerName: string;
  ownerAadharMasked: string | null;
  surveyNumber: string;
  rrCode?: string;
  rrStatus?: string;
  rrType?: string;
}

export default function CompensationPage() {
  const [records, setRecords] = useState<CompensationItem[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [availableParcels, setAvailableParcels] = useState<AvailableParcel[]>([]);
  const [aggregates, setAggregates] = useState({
    totalCount: 0,
    totalAssessed: 0,
    totalDisbursed: 0,
    pendingAmount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState<CompensationItem | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Process Payment Modal State
  const [showProcessModal, setShowProcessModal] = useState(false);
  const [processMode, setProcessMode] = useState<"disburse" | "create">("disburse");
  const [modalProjectId, setModalProjectId] = useState("");
  const [targetCompId, setTargetCompId] = useState("");
  const [trancheAmount, setTrancheAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"DBT" | "Cheque" | "RTGS" | "Escrow">("DBT");
  const [utrInput, setUtrInput] = useState("");
  const [newParcelId, setNewParcelId] = useState("");
  const [newAssessed, setNewAssessed] = useState("");
  const [newInitialDisbursed, setNewInitialDisbursed] = useState("0");
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (projectFilter !== "all") qs.set("projectId", projectFilter);
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const res = await apiFetch<{
        compensations: CompensationItem[];
        aggregates: typeof aggregates;
        projects: Array<{ id: string; code: string; name: string }>;
        availableParcels: AvailableParcel[];
      }>(`/api/compensations?${qs.toString()}`);

      setRecords(res.compensations);
      setAggregates(res.aggregates);
      setProjects(res.projects || []);
      setAvailableParcels(res.availableParcels);
      setErrorMsg(null);
      setSelectedRecord((prev) =>
        prev ? res.compensations.find((c) => c.id === prev.id) || null : null
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load compensations");
    } finally {
      setLoading(false);
    }
  }, [projectFilter, searchTerm, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);

  const handleAuthorizeAction = async (
    compId: string,
    action: "approve" | "disburse",
    payload?: { amount?: number; paymentMethod?: string; utrNumber?: string }
  ) => {
    setActionBusy(true);
    setFormError(null);
    try {
      await apiFetch(`/api/compensations/${compId}/authorize`, {
        method: "PATCH",
        body: JSON.stringify({ action, ...payload }),
      });
      await loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authorization action failed";
      setFormError(msg);
      setErrorMsg(msg);
    } finally {
      setActionBusy(false);
    }
  };

  const openProcessModal = () => {
    const pendingList = records.filter((r) => r.status !== "disbursed" && r.status !== "disputed");
    const defaultProjId =
      projectFilter !== "all"
        ? projectFilter
        : pendingList[0]?.projectId || availableParcels[0]?.projectId || projects[0]?.id || "";
    setModalProjectId(defaultProjId);

    const scopedPending = pendingList.filter((r) => !defaultProjId || r.projectId === defaultProjId);
    const scopedParcels = availableParcels.filter((p) => !defaultProjId || p.projectId === defaultProjId);

    if (scopedPending.length > 0) {
      setProcessMode("disburse");
      setTargetCompId(scopedPending[0].id);
      setTrancheAmount(String(scopedPending[0].assessedAmount - scopedPending[0].disbursedAmount));
    } else if (pendingList.length > 0) {
      setProcessMode("disburse");
      setTargetCompId(pendingList[0].id);
      setTrancheAmount(String(pendingList[0].assessedAmount - pendingList[0].disbursedAmount));
    } else {
      setProcessMode("create");
    }
    setNewParcelId(scopedParcels[0]?.id || "");
    setUtrInput("");
    setFormError(null);
    setShowProcessModal(true);
  };

  const handleProcessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    setFormError(null);
    try {
      if (processMode === "disburse") {
        if (!targetCompId) throw new Error("Select a compensation award to disburse.");
        await apiFetch(`/api/compensations/${targetCompId}/authorize`, {
          method: "PATCH",
          body: JSON.stringify({
            action: "disburse",
            amount: trancheAmount ? Number(trancheAmount) : undefined,
            paymentMethod,
            utrNumber: utrInput.trim() || undefined,
          }),
        });
      } else {
        if (!newParcelId) throw new Error("Select an R&R-listed parcel to assess compensation.");
        await apiFetch("/api/compensations", {
          method: "POST",
          body: JSON.stringify({
            projectId: modalProjectId || undefined,
            parcelId: newParcelId,
            assessedAmount: Number(newAssessed),
            disbursedAmount: Number(newInitialDisbursed || 0),
            paymentMethod,
            utrNumber: utrInput.trim() || undefined,
          }),
        });
      }
      setShowProcessModal(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to process payment");
    } finally {
      setActionBusy(false);
    }
  };

  const handleExportCsv = () => {
    const qs = new URLSearchParams();
    if (projectFilter !== "all") qs.set("projectId", projectFilter);
    if (searchTerm.trim()) qs.set("search", searchTerm.trim());
    if (statusFilter !== "all") qs.set("status", statusFilter);
    window.open(`/api/compensations/export?${qs.toString()}`, "_blank");
  };

  const pendingRecords = records.filter((r) => r.status !== "disbursed" && r.status !== "disputed");
  const completionPct =
    aggregates.totalAssessed > 0
      ? ((aggregates.totalDisbursed / aggregates.totalAssessed) * 100).toFixed(1)
      : "0.0";

  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.08 } },
  };
  const itemVars = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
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
          <button
            onClick={handleExportCsv}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            onClick={openProcessModal}
            className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary"
          >
            <Wallet className="w-4 h-4" />
            Process Payment
          </button>
        </div>
      </motion.div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 text-xs font-secondary flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline ml-4">Dismiss</button>
        </div>
      )}

      <motion.div variants={itemVars}>
        <AcquisitionFlowBar currentStage="compensation" />
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Landmark className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total Assessed Value</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{formatCurrency(aggregates.totalAssessed)}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Across {aggregates.totalCount} total parcels</p>
        </div>

        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <ShieldCheck className="w-16 h-16 text-[#ABFF02]" />
          </div>
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1">Total Disbursed</p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{formatCurrency(aggregates.totalDisbursed)}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3" /> {completionPct}% completion rate
          </p>
        </div>

        <div className="bg-[#FB6B3C]/5 backdrop-blur-md border border-[#FB6B3C]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <AlertCircle className="w-16 h-16 text-[#FB6B3C]" />
          </div>
          <p className="text-[10px] font-mono text-[#FB6B3C]/70 uppercase tracking-widest mb-1">Pending Disbursement</p>
          <h3 className="text-2xl font-medium text-[#FB6B3C] font-secondary">{formatCurrency(aggregates.pendingAmount)}</h3>
          <p className="text-xs text-[#FB6B3C]/50 mt-2 font-secondary">Requires authorization</p>
        </div>
      </motion.div>

      {/* Main Table Area */}
      <motion.div variants={itemVars} className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between bg-white/[0.02]">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by owner name, award, or parcel code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-black/40 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Filter className="w-4 h-4 text-white/40" />
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            >
              <option value="all">All Statuses</option>
              <option value="disbursed">Disbursed</option>
              <option value="approved">Approved</option>
              <option value="assessed">Assessed</option>
              <option value="pending">Pending</option>
              <option value="disputed">Disputed</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-mono text-white/40 uppercase tracking-widest bg-white/[0.02]">
                <th className="p-4 font-normal">Beneficiary & Parcel</th>
                <th className="p-4 font-normal">R&R Ref</th>
                <th className="p-4 font-normal text-right">Assessed Amount</th>
                <th className="p-4 font-normal text-right">Disbursed Amount</th>
                <th className="p-4 font-normal">Status</th>
                <th className="p-4 font-normal text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/50 text-sm font-secondary">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Loading compensation ledger...
                  </td>
                </tr>
              )}
              {!loading &&
                groupByProject(records).map((group) => (
                  <React.Fragment key={group.projectId}>
                    <tr className="bg-[#ABFF02]/[0.04] border-y border-[#ABFF02]/15">
                      <td colSpan={6} className="px-4 py-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#ABFF02] font-secondary tracking-wide">
                            Project: {group.projectName}
                          </span>
                          <span className="text-[11px] font-mono text-white/50">
                            {group.projectCode ? `${group.projectCode} • ` : ""}
                            {group.items.length} compensation record(s)
                          </span>
                        </div>
                      </td>
                    </tr>
                    {group.items.map((comp) => (
                      <tr key={comp.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-white font-secondary">{comp.ownerName}</span>
                            <span className="text-xs text-white/40 font-mono mt-0.5">
                              {comp.plotNo ? `Plot ${comp.plotNo}` : comp.parcelCode} • {comp.code}
                            </span>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="text-xs text-white/70 font-mono bg-white/5 px-2 py-1 rounded border border-white/10">
                            {comp.rrCode || "Linked"}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          <span className="text-sm text-white font-mono">{formatCurrency(comp.assessedAmount)}</span>
                        </td>
                        <td className="p-4 text-right">
                          <span className={`text-sm font-mono ${comp.disbursedAmount > 0 ? "text-[#ABFF02]" : "text-white/40"}`}>
                            {comp.disbursedAmount > 0 ? formatCurrency(comp.disbursedAmount) : "—"}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            {comp.status === "disbursed" && (
                              <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#ABFF02]/10 border border-[#ABFF02]/20 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider">
                                <CheckCircle2 className="w-3 h-3" /> Disbursed
                              </span>
                            )}
                            {comp.status === "approved" && (
                              <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#3b82f6]/10 border border-[#3b82f6]/20 text-[#3b82f6] text-[10px] font-mono uppercase tracking-wider">
                                <ShieldCheck className="w-3 h-3" /> Approved
                              </span>
                            )}
                            {comp.status === "assessed" && (
                              <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 text-[#FB6B3C] text-[10px] font-mono uppercase tracking-wider">
                                <Clock className="w-3 h-3" /> Assessed
                              </span>
                            )}
                            {comp.status === "pending" && (
                              <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/10 border border-white/20 text-white/60 text-[10px] font-mono uppercase tracking-wider">
                                <Clock className="w-3 h-3" /> Pending
                              </span>
                            )}
                            {comp.status === "disputed" && (
                              <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-mono uppercase tracking-wider">
                                <AlertCircle className="w-3 h-3" /> Disputed
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => setSelectedRecord(comp)}
                            className="text-xs text-[#ABFF02] opacity-80 group-hover:opacity-100 transition-opacity hover:underline font-secondary"
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}

              {!loading && records.length === 0 && (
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

      {/* DETAILS MODAL */}
      <AnimatePresence>
        {selectedRecord && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedRecord(null)} />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex items-start justify-between p-6 border-b border-white/5 bg-black/20">
                <div>
                  <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                    Compensation Details
                    <span className="px-2 py-0.5 rounded text-[10px] bg-white/10 text-white/70 border border-white/20 uppercase tracking-widest font-mono">
                      {selectedRecord.status}
                    </span>
                  </h2>
                  <p className="text-sm text-white/50 mt-1 font-mono">
                    {selectedRecord.parcelCode} • {selectedRecord.code} • {selectedRecord.projectName}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Beneficiary</p>
                    <p className="text-base text-white font-medium">{selectedRecord.ownerName}</p>
                    <p className="text-xs text-white/40 mt-1 font-mono">
                      Aadhaar: {selectedRecord.ownerAadharMasked || "XXXX-XXXX-0000"}
                    </p>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Bank Account</p>
                    <p className="text-base text-white font-medium">{selectedRecord.bankName || "State Bank of India"}</p>
                    <p className="text-xs text-white/40 mt-1 font-mono">
                      Acct: {selectedRecord.accountNumberMasked || "—"} | IFSC: {selectedRecord.ifscCode || "—"}
                    </p>
                  </div>
                </div>

                {/* Calculation Breakdown */}
                <div className="bg-black/40 border border-white/10 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-white/5 bg-white/[0.02]">
                    <h3 className="text-sm font-medium text-white flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#5DFBC1]" /> Assessment Breakdown (RFCTLARR)
                    </h3>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-white/60">Base Land Value (Guideline)</span>
                      <span className="text-white font-mono">{formatCurrency(selectedRecord.baseLandValue)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-white/60">Solatium (100% of Base)</span>
                      <span className="text-white font-mono">{formatCurrency(selectedRecord.solatiumAmount)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-white/60">Structures & Assets Valuation</span>
                      <span className="text-white font-mono">{formatCurrency(selectedRecord.structuresValue)}</span>
                    </div>
                    <div className="pt-3 border-t border-white/10 flex justify-between items-center">
                      <span className="text-white font-medium">Total Assessed Value</span>
                      <span className="text-xl text-[#ABFF02] font-mono">{formatCurrency(selectedRecord.assessedAmount)}</span>
                    </div>
                    {selectedRecord.disbursedAmount > 0 && (
                      <div className="flex justify-between items-center text-xs text-white/60">
                        <span>Disbursed So Far ({selectedRecord.paymentMethod})</span>
                        <span className="font-mono text-[#5DFBC1]">{formatCurrency(selectedRecord.disbursedAmount)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Payment Trail */}
                <div className="bg-black/40 border border-white/10 rounded-xl p-5">
                  <h3 className="text-sm font-medium text-white mb-4">Payment Trail</h3>
                  <div className="space-y-4 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px before:h-full before:w-0.5 before:bg-white/10">
                    <div className="relative flex items-center gap-4">
                      <div className="w-4 h-4 rounded-full border-2 border-[#5DFBC1] bg-[#0a1414] shrink-0 z-10" />
                      <div>
                        <p className="text-sm text-white font-medium">Assessment Finalized</p>
                        <p className="text-xs text-white/40 font-mono mt-0.5">
                          {new Date(selectedRecord.assessedAt).toLocaleDateString("en-IN")} • {selectedRecord.parcelCode}
                        </p>
                      </div>
                    </div>
                    <div className="relative flex items-center gap-4">
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          ["approved", "disbursed"].includes(selectedRecord.status)
                            ? "border-[#5DFBC1] bg-[#0a1414]"
                            : "border-white/20 bg-[#0a1414]"
                        } shrink-0 z-10`}
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            ["approved", "disbursed"].includes(selectedRecord.status) ? "text-white" : "text-white/40"
                          }`}
                        >
                          Financial Approval
                        </p>
                        {selectedRecord.approvedAt && (
                          <p className="text-xs text-white/40 font-mono mt-0.5">
                            {new Date(selectedRecord.approvedAt).toLocaleDateString("en-IN")}
                            {selectedRecord.approvedByName ? ` by ${selectedRecord.approvedByName}` : ""}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="relative flex items-center gap-4">
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          selectedRecord.status === "disbursed"
                            ? "border-[#ABFF02] bg-[#ABFF02]"
                            : "border-white/20 bg-[#0a1414]"
                        } shrink-0 z-10`}
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            selectedRecord.status === "disbursed" ? "text-[#ABFF02]" : "text-white/40"
                          }`}
                        >
                          Fund Disbursed
                        </p>
                        {selectedRecord.utrNumber && (
                          <p className="text-xs text-white/40 font-mono mt-0.5">
                            UTR: {selectedRecord.utrNumber}
                            {selectedRecord.disbursedAt
                              ? ` • ${new Date(selectedRecord.disbursedAt).toLocaleDateString("en-IN")}`
                              : " (Partial)"}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-white/5 bg-black/20 flex justify-end gap-3">
                <button
                  onClick={() => setSelectedRecord(null)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors"
                >
                  Close
                </button>
                {selectedRecord.status !== "disbursed" && selectedRecord.status !== "disputed" && (
                  <>
                    {(selectedRecord.status === "pending" || selectedRecord.status === "assessed") && (
                      <button
                        disabled={actionBusy}
                        onClick={() => void handleAuthorizeAction(selectedRecord.id, "approve")}
                        className="px-4 py-2 bg-[#3b82f6]/20 hover:bg-[#3b82f6]/30 border border-[#3b82f6]/40 text-blue-200 font-medium rounded-lg text-sm transition-colors disabled:opacity-50"
                      >
                        Approve Award
                      </button>
                    )}
                    <button
                      disabled={actionBusy}
                      onClick={() => void handleAuthorizeAction(selectedRecord.id, "disburse")}
                      className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-medium rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center gap-2"
                    >
                      {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Authorize & Disburse
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PROCESS PAYMENT / NEW AWARD MODAL */}
      <AnimatePresence>
        {showProcessModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowProcessModal(false)} />
            <motion.form
              onSubmit={handleProcessSubmit}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#0a1414] border border-white/10 rounded-2xl p-6 space-y-5 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#ABFF02]" /> Process Compensation Payment
                </h2>
                <button
                  type="button"
                  onClick={() => setShowProcessModal(false)}
                  className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/60"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex gap-2 bg-black/40 p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  disabled={pendingRecords.length === 0}
                  onClick={() => setProcessMode("disburse")}
                  className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                    processMode === "disburse"
                      ? "bg-[#ABFF02] text-black"
                      : "text-white/60 hover:text-white disabled:opacity-30"
                  }`}
                >
                  Disburse Pending ({pendingRecords.length})
                </button>
                <button
                  type="button"
                  disabled={availableParcels.length === 0}
                  onClick={() => setProcessMode("create")}
                  className={`flex-1 py-1.5 rounded text-xs font-medium transition-colors ${
                    processMode === "create"
                      ? "bg-[#ABFF02] text-black"
                      : "text-white/60 hover:text-white disabled:opacity-30"
                  }`}
                >
                  New Assessment ({availableParcels.length})
                </button>
              </div>

              {formError && (
                <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-red-200 text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                  Select Project
                </label>
                <select
                  required
                  value={modalProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setModalProjectId(pid);
                    const nextPending = pendingRecords.filter((r) => !pid || r.projectId === pid);
                    setTargetCompId(nextPending[0]?.id || "");
                    if (nextPending[0]) {
                      setTrancheAmount(String(nextPending[0].assessedAmount - nextPending[0].disbursedAmount));
                    }
                    const nextParcels = availableParcels.filter((p) => !pid || p.projectId === pid);
                    setNewParcelId(nextParcels[0]?.id || "");
                  }}
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                >
                  {projects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.name} ({proj.code})
                    </option>
                  ))}
                </select>
              </div>

              {processMode === "disburse" ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                      Select Beneficiary Award
                    </label>
                    <select
                      value={targetCompId}
                      onChange={(e) => {
                        const chosen = pendingRecords.find((r) => r.id === e.target.value);
                        setTargetCompId(e.target.value);
                        if (chosen) {
                          setTrancheAmount(String(chosen.assessedAmount - chosen.disbursedAmount));
                        }
                      }}
                      className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                    >
                      {pendingRecords
                        .filter((r) => !modalProjectId || r.projectId === modalProjectId)
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.code} — {r.ownerName} ({r.plotNo ? `Plot ${r.plotNo}` : r.parcelCode}, Balance:{" "}
                            {formatCurrency(r.assessedAmount - r.disbursedAmount)})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                      Disbursement Amount (INR)
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={trancheAmount}
                      onChange={(e) => setTrancheAmount(e.target.value)}
                      className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                      Select R&R-Listed Parcel
                    </label>
                    <select
                      required
                      value={newParcelId}
                      onChange={(e) => setNewParcelId(e.target.value)}
                      className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                    >
                      {availableParcels
                        .filter((p) => !modalProjectId || p.projectId === modalProjectId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.plotNo ? `Plot ${p.plotNo} (${p.code})` : p.code} — {p.ownerName}
                            {p.rrCode ? ` [R&R: ${p.rrCode}]` : ""}
                          </option>
                        ))}
                    </select>
                    {availableParcels.filter((p) => !modalProjectId || p.projectId === modalProjectId).length === 0 && (
                      <p className="text-[11px] text-[#FB6B3C] mt-1.5">
                        No R&R-listed parcels pending compensation in this project. Initiate R&R first in R&R Workflow.
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                        Assessed Award (INR)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        placeholder="e.g. 1200000"
                        value={newAssessed}
                        onChange={(e) => setNewAssessed(e.target.value)}
                        className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                        Initial Disbursed (INR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newInitialDisbursed}
                        onChange={(e) => setNewInitialDisbursed(e.target.value)}
                        className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                    Payment Method
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as any)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="DBT">DBT</option>
                    <option value="RTGS">RTGS</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Escrow">Escrow</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                    UTR / Ref (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProcessModal(false)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {actionBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {processMode === "disburse" ? "Confirm Disbursement" : "Create Assessment"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
