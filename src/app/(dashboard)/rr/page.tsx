"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  HeartHandshake,
  Search,
  Filter,
  Home,
  Briefcase,
  CheckCircle2,
  Clock,
  Calendar,
  Download,
  ChevronRight,
  X,
  User,
  FileText,
  Loader2,
  Plus,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { groupByProject } from "@/lib/group-by-project";
import { AcquisitionFlowBar } from "@/components/workflow/AcquisitionFlowBar";

interface RRItem {
  id: string;
  code: string;
  familyId: string;
  familyCode: string;
  headOfFamily: string;
  parcelId: string | null;
  parcelCode: string | null;
  plotNo: string | null;
  surveyNumber: string | null;
  parcelOwnerName: string | null;
  projectId: string;
  projectCode?: string;
  projectName: string;
  type: "resettlement" | "rehabilitation";
  description: string;
  status: string;
  benefits: string[];
  startDate: string;
  completionDate: string | null;
}

interface FamilyOption {
  id: string;
  code: string;
  headOfFamily: string;
  parcelId: string | null;
  projectId: string;
  projectName: string;
}

interface RRParcelItem {
  id: string;
  code: string;
  plotNo: string | null;
  surveyNumber: string;
  ownerName: string;
  areaAcres: number;
  parcelStatus: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  familyId: string | null;
  familyCode: string | null;
  headOfFamily: string | null;
  rrRecordId: string | null;
  rrCode: string | null;
  rrStatus: string | null;
  rrType: "resettlement" | "rehabilitation" | null;
}

export default function RRPage() {
  const [records, setRecords] = useState<RRItem[]>([]);
  const [families, setFamilies] = useState<FamilyOption[]>([]);
  const [parcels, setParcels] = useState<RRParcelItem[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [aggregates, setAggregates] = useState({
    totalRecords: 0,
    resettlementCount: 0,
    rehabCount: 0,
    completedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedRR, setSelectedRR] = useState<RRItem | null>(null);
  const [busy, setBusy] = useState(false);

  // Initiate R&R Plan Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProjectId, setNewProjectId] = useState("");
  const [newParcelId, setNewParcelId] = useState("");
  const [newFamilyId, setNewFamilyId] = useState("");
  const [newType, setNewType] = useState<"resettlement" | "rehabilitation">("resettlement");
  const [newDesc, setNewDesc] = useState("");
  const [newBenefitsText, setNewBenefitsText] = useState("Housing plot allocation, Shifting allowance");
  const [newStatus, setNewStatus] = useState<"plan-prepared" | "in-progress">("plan-prepared");

  const loadRR = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (projectFilter !== "all") qs.set("projectId", projectFilter);
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      if (typeFilter !== "all") qs.set("type", typeFilter);
      const res = await apiFetch<{
        records: RRItem[];
        aggregates: typeof aggregates;
        families: FamilyOption[];
        parcels: RRParcelItem[];
        projects: Array<{ id: string; code: string; name: string }>;
      }>(`/api/rr?${qs.toString()}`);

      setRecords(res.records);
      setAggregates(res.aggregates);
      setFamilies(res.families);
      setParcels(res.parcels || []);
      setProjects(res.projects || []);
      setErrorMsg(null);
      setSelectedRR((prev) => (prev ? res.records.find((r) => r.id === prev.id) || null : null));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load R&R records");
    } finally {
      setLoading(false);
    }
  }, [projectFilter, searchTerm, typeFilter]);

  useEffect(() => {
    const t = setTimeout(() => void loadRR(), 150);
    return () => clearTimeout(t);
  }, [loadRR]);

  const formatDate = (isoString?: string | null) => {
    if (!isoString) return "—";
    return new Date(isoString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const handleRRAction = async (id: string, action: "start" | "complete") => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/rr/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      await loadRR();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update R&R record");
    } finally {
      setBusy(false);
    }
  };

  const openCreateModal = (presetParcel?: RRParcelItem) => {
    const targetProjectId =
      presetParcel?.projectId ||
      (projectFilter !== "all" ? projectFilter : projects[0]?.id || parcels[0]?.projectId || "");
    const projectParcels = parcels.filter((p) => !targetProjectId || p.projectId === targetProjectId);
    const chosenParcel = presetParcel || projectParcels.find((p) => !p.rrRecordId) || projectParcels[0];
    setNewProjectId(targetProjectId);
    setNewParcelId(chosenParcel?.id || "");
    setNewFamilyId(chosenParcel?.familyId || "");
    setNewType("resettlement");
    setNewDesc("");
    setNewBenefitsText("Housing plot allocation, Shifting allowance");
    setNewStatus("plan-prepared");
    setErrorMsg(null);
    setShowCreateModal(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const benefits = newBenefitsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (benefits.length === 0) throw new Error("Enter at least one entitlement benefit.");
      if (!newParcelId && !newFamilyId) throw new Error("Select a project and parcel to initiate R&R.");

      await apiFetch("/api/rr", {
        method: "POST",
        body: JSON.stringify({
          projectId: newProjectId || undefined,
          parcelId: newParcelId || undefined,
          familyId: newFamilyId || undefined,
          type: newType,
          description: newDesc.trim(),
          benefits,
          status: newStatus,
        }),
      });
      setShowCreateModal(false);
      await loadRR();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to initiate R&R plan");
    } finally {
      setBusy(false);
    }
  };

  const handleExportReport = () => {
    const qs = new URLSearchParams({ format: "csv" });
    if (projectFilter !== "all") qs.set("projectId", projectFilter);
    if (searchTerm.trim()) qs.set("search", searchTerm.trim());
    if (typeFilter !== "all") qs.set("type", typeFilter);
    window.open(`/api/rr?${qs.toString()}`, "_blank");
  };

  const completionRate =
    aggregates.totalRecords > 0
      ? ((aggregates.completedCount / aggregates.totalRecords) * 100).toFixed(1)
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
            <HeartHandshake className="w-6 h-6 text-[#ABFF02]" />
            Rehabilitation & Resettlement
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Track alternative housing, employment generation, and socio-economic restoration.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportReport}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>
          <button
            onClick={() => openCreateModal()}
            className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary"
          >
            <Plus className="w-4 h-4" />
            Initiate R&R Plan
          </button>
        </div>
      </motion.div>

      <motion.div variants={itemVars}>
        <AcquisitionFlowBar currentStage="rr" />
      </motion.div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 text-xs flex justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline">Dismiss</button>
        </div>
      )}

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5">
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total R&R Plans</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{aggregates.totalRecords}</h3>
          <div className="mt-2 w-full bg-white/5 h-1 rounded-full overflow-hidden">
            <div className="bg-white/30 h-full w-full" />
          </div>
        </div>

        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5">
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1 flex items-center gap-1.5">
            <Home className="w-3 h-3" /> Resettlements
          </p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{aggregates.resettlementCount}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary">Alternative housing provided</p>
        </div>

        <div className="bg-[#5DFBC1]/5 backdrop-blur-md border border-[#5DFBC1]/20 rounded-xl p-5">
          <p className="text-[10px] font-mono text-[#5DFBC1]/70 uppercase tracking-widest mb-1 flex items-center gap-1.5">
            <Briefcase className="w-3 h-3" /> Rehabilitations
          </p>
          <h3 className="text-2xl font-medium text-[#5DFBC1] font-secondary">{aggregates.rehabCount}</h3>
          <p className="text-xs text-[#5DFBC1]/50 mt-2 font-secondary">Employment & skill training</p>
        </div>

        <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-xl p-5">
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Overall Completion</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{completionRate}%</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Successfully delivered</p>
        </div>
      </motion.div>

      {/* Main Content */}
      <motion.div variants={itemVars} className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between bg-white/[0.02]">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by family head, code, or plan..."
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
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            >
              <option value="all">All R&R Types</option>
              <option value="resettlement">Resettlement (Housing)</option>
              <option value="rehabilitation">Rehabilitation (Livelihood)</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-white/5 custom-scrollbar overflow-y-auto max-h-[680px]">
          {loading && (
            <div className="p-12 text-center text-white/50 text-sm font-secondary">
              <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
              Loading parcels & R&R plans...
            </div>
          )}

          {!loading &&
            groupByProject(
              typeFilter === "all"
                ? parcels
                : parcels.filter((p) => p.rrType === typeFilter)
            ).map((group) => {
              const initiatedCount = group.items.filter((p) => Boolean(p.rrRecordId)).length;
              return (
                <div key={group.projectId} className="divide-y divide-white/5">
                  <div className="px-6 py-3 bg-[#ABFF02]/[0.05] border-y border-[#ABFF02]/15 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-[#ABFF02] tracking-wide font-secondary">
                        Project: {group.projectName}
                      </span>
                      {group.projectCode && (
                        <span className="text-[10px] font-mono text-white/50 bg-black/40 px-2 py-0.5 rounded border border-white/10">
                          {group.projectCode}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-white/60">
                      {group.items.length} parcel(s) • {initiatedCount} with R&R initiated
                    </span>
                  </div>

                  {group.items.map((parcel) => {
                    const matchedRecord = parcel.rrRecordId
                      ? records.find((r) => r.id === parcel.rrRecordId) || null
                      : null;
                    const isCompleted = parcel.rrStatus
                      ? ["rehabilitated", "resettled", "completed"].includes(parcel.rrStatus)
                      : false;
                    const isResettlement = parcel.rrType === "resettlement";

                    return (
                      <div
                        key={parcel.id}
                        className="p-5 hover:bg-white/[0.02] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 lg:w-1/3">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-white font-mono">
                              {parcel.plotNo ? `Plot ${parcel.plotNo}` : parcel.code}
                            </span>
                            <span className="text-[10px] font-mono text-white/50 bg-white/5 px-2 py-0.5 rounded border border-white/10">
                              {parcel.code}
                            </span>
                            {parcel.rrType && (
                              <span
                                className={`px-2 py-0.5 rounded text-[9px] font-mono uppercase tracking-wider border ${
                                  isResettlement
                                    ? "bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]"
                                    : "bg-[#5DFBC1]/10 border-[#5DFBC1]/30 text-[#5DFBC1]"
                                }`}
                              >
                                {parcel.rrType}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-white/60 font-secondary truncate">
                            Owner: {parcel.headOfFamily || parcel.ownerName}
                          </p>
                          <p className="text-[11px] font-mono text-white/40">
                            {parcel.surveyNumber} • {parcel.areaAcres.toFixed(4)} ac •{" "}
                            {parcel.familyCode ? `Family ${parcel.familyCode}` : "No household linked yet"}
                          </p>
                        </div>

                        <div className="lg:w-2/5 text-xs text-white/70 font-secondary">
                          {matchedRecord ? (
                            <div className="bg-black/25 border border-white/5 rounded-lg p-3 space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] font-mono text-white/45">
                                <span>{matchedRecord.code}</span>
                                <span>Start: {formatDate(matchedRecord.startDate)}</span>
                              </div>
                              <p className="text-white/85 line-clamp-2">{matchedRecord.description}</p>
                            </div>
                          ) : (
                            <p className="text-white/40 italic">
                              Eligible for R&R — initiate a plan to unlock this plot in Compensation.
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 justify-end shrink-0">
                          {parcel.rrStatus ? (
                            <span
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider border ${
                                isCompleted
                                  ? "bg-[#ABFF02]/10 border-[#ABFF02]/20 text-[#ABFF02]"
                                  : "bg-[#5DFBC1]/10 border-[#5DFBC1]/20 text-[#5DFBC1]"
                              }`}
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              {parcel.rrStatus.replace("-", " ")}
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider border bg-white/5 border-white/10 text-white/50">
                              Not Initiated
                            </span>
                          )}

                          {matchedRecord ? (
                            <button
                              type="button"
                              onClick={() => setSelectedRR(matchedRecord)}
                              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-[#ABFF02] font-medium flex items-center gap-1 transition-colors"
                            >
                              Manage Plan <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openCreateModal(parcel)}
                              className="px-3 py-1.5 rounded-lg bg-[#ABFF02] hover:bg-[#bbf041] text-black text-xs font-semibold transition-colors"
                            >
                              Initiate R&R
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

          {!loading &&
            (typeFilter === "all"
              ? parcels.length === 0
              : parcels.filter((p) => p.rrType === typeFilter).length === 0) && (
              <div className="p-12 text-center text-white/40 font-secondary text-sm">
                No parcels or R&R records found matching your criteria.
              </div>
            )}
        </div>
      </motion.div>

      {/* DOSSIER MODAL */}
      <AnimatePresence>
        {selectedRR && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedRR(null)} />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex items-start justify-between p-6 border-b border-white/5 bg-black/20">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-semibold text-white">R&R Plan Execution</h2>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border ${
                        selectedRR.type === "resettlement"
                          ? "bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]"
                          : "bg-[#5DFBC1]/10 border-[#5DFBC1]/30 text-[#5DFBC1]"
                      }`}
                    >
                      {selectedRR.type}
                    </span>
                  </div>
                  <p className="text-sm text-white/50 mt-1 font-mono">
                    {selectedRR.code} • {selectedRR.projectName}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRR(null)}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                <div className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-white">{selectedRR.headOfFamily}</h3>
                      <p className="text-xs text-white/50 font-mono">Family: {selectedRR.familyCode}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest">Plan Status</p>
                    <p
                      className={`text-sm font-mono mt-0.5 ${
                        ["rehabilitated", "resettled", "completed"].includes(selectedRR.status)
                          ? "text-[#ABFF02]"
                          : "text-white"
                      }`}
                    >
                      {selectedRR.status.toUpperCase().replace("-", " ")}
                    </p>
                  </div>
                </div>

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
                    <h3 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">
                      Entitlements Delivered
                    </h3>
                    <div className="flex flex-col gap-2">
                      {selectedRR.benefits.map((benefit, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 bg-white/[0.02] border border-white/5 rounded-lg"
                        >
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
                        <p className="text-xs text-white/40 font-mono mt-0.5">Start: {formatDate(selectedRR.startDate)}</p>
                      </div>
                    </div>
                    <div className="relative flex items-center gap-4">
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          selectedRR.status !== "plan-prepared"
                            ? "border-[#5DFBC1] bg-[#0a1414]"
                            : "border-white/20 bg-[#0a1414]"
                        } shrink-0 z-10`}
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            selectedRR.status !== "plan-prepared" ? "text-white" : "text-white/40"
                          }`}
                        >
                          Benefits Allocated
                        </p>
                        {selectedRR.status !== "plan-prepared" && (
                          <p className="text-xs text-white/40 font-mono mt-0.5">Resources locked</p>
                        )}
                      </div>
                    </div>
                    <div className="relative flex items-center gap-4">
                      <div
                        className={`w-4 h-4 rounded-full border-2 ${
                          ["rehabilitated", "resettled", "completed"].includes(selectedRR.status)
                            ? "border-[#ABFF02] bg-[#ABFF02]"
                            : "border-white/20 bg-[#0a1414]"
                        } shrink-0 z-10`}
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            ["rehabilitated", "resettled", "completed"].includes(selectedRR.status)
                              ? "text-[#ABFF02]"
                              : "text-white/40"
                          }`}
                        >
                          Plan Completed
                        </p>
                        {selectedRR.completionDate && (
                          <p className="text-xs text-white/40 font-mono mt-0.5">
                            Done: {formatDate(selectedRR.completionDate)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-white/5 bg-black/20 flex justify-end gap-3">
                <button
                  onClick={() => setSelectedRR(null)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors"
                >
                  Close
                </button>
                {selectedRR.status === "plan-prepared" && (
                  <button
                    disabled={busy}
                    onClick={() => void handleRRAction(selectedRR.id, "start")}
                    className="px-4 py-2 bg-[#5DFBC1]/20 hover:bg-[#5DFBC1]/30 border border-[#5DFBC1]/40 text-[#5DFBC1] font-medium rounded-lg text-sm transition-colors disabled:opacity-50"
                  >
                    Start Progress
                  </button>
                )}
                {!["rehabilitated", "resettled", "completed"].includes(selectedRR.status) && (
                  <button
                    disabled={busy}
                    onClick={() => void handleRRAction(selectedRR.id, "complete")}
                    className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-medium rounded-lg text-sm transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Mark as Completed
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* INITIATE R&R MODAL */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowCreateModal(false)} />
            <motion.form
              onSubmit={handleCreateSubmit}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#0a1414] border border-white/10 rounded-2xl p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <HeartHandshake className="w-5 h-5 text-[#ABFF02]" /> Initiate R&R Plan
                </h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/60"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Select Project</label>
                <select
                  required
                  value={newProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setNewProjectId(pid);
                    const nextParcel = parcels.find((p) => p.projectId === pid);
                    setNewParcelId(nextParcel?.id || "");
                    setNewFamilyId(nextParcel?.familyId || "");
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

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                  Select Parcel / Plot (All Project Parcels)
                </label>
                <select
                  required
                  value={newParcelId}
                  onChange={(e) => {
                    const parcelId = e.target.value;
                    setNewParcelId(parcelId);
                    const chosen = parcels.find((p) => p.id === parcelId);
                    setNewFamilyId(chosen?.familyId || "");
                  }}
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                >
                  {parcels
                    .filter((p) => !newProjectId || p.projectId === newProjectId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.plotNo ? `Plot ${p.plotNo} (${p.code})` : p.code} — {p.ownerName}
                        {p.rrStatus ? ` [R&R: ${p.rrStatus}]` : " [Ready]"}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                  Affected Family (Auto-Linked or Select)
                </label>
                <select
                  value={newFamilyId}
                  onChange={(e) => setNewFamilyId(e.target.value)}
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                >
                  <option value="">Auto-link parcel household / owner</option>
                  {families
                    .filter((f) => !newProjectId || f.projectId === newProjectId)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.headOfFamily}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Plan Type</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="resettlement">Resettlement (Housing)</option>
                    <option value="rehabilitation">Rehabilitation (Livelihood)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Initial Stage</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="plan-prepared">Plan Prepared</option>
                    <option value="in-progress">In Progress</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Resolution Description</label>
                <textarea
                  required
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Describe housing allotment or livelihood entitlement resolution..."
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                  Entitlements (comma-separated)
                </label>
                <input
                  required
                  value={newBenefitsText}
                  onChange={(e) => setNewBenefitsText(e.target.value)}
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create R&R Plan
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
