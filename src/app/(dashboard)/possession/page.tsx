"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Landmark,
  Search,
  Filter,
  ShieldCheck,
  Map,
  FileText,
  CheckCircle2,
  Download,
  X,
  Stamp,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { groupByProject } from "@/lib/group-by-project";
import { AcquisitionFlowBar } from "@/components/workflow/AcquisitionFlowBar";

interface PossessionItem {
  id: string;
  code: string;
  parcelId: string;
  parcelCode: string;
  plotNo?: string | null;
  surveyNumber: string;
  locality: string;
  areaAcres: number;
  ownerName: string;
  projectId: string;
  projectCode?: string;
  projectName: string;
  possessionDate: string;
  authority: string;
  status: "pending" | "taken" | "recorded" | "disputed";
  certificateNumber: string | null;
  recordedByName: string | null;
  documents: Array<{ id: string; code: string; name: string; type: string }>;
}

interface AvailableParcel {
  id: string;
  code: string;
  plotNo?: string | null;
  projectId: string;
  projectName: string;
  authorityName?: string;
  ownerName: string;
  surveyNumber: string;
  status: string;
  compCode?: string;
  compStatus?: string;
}

export default function PossessionPage() {
  const [possessions, setPossessions] = useState<PossessionItem[]>([]);
  const [projects, setProjects] = useState<
    Array<{ id: string; code: string; name: string; authorityName?: string }>
  >([]);
  const [availableParcels, setAvailableParcels] = useState<AvailableParcel[]>([]);
  const [aggregates, setAggregates] = useState({
    totalPossessions: 0,
    takenCount: 0,
    recordedCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedCertificate, setSelectedCertificate] = useState<PossessionItem | null>(null);
  const [busy, setBusy] = useState(false);

  // Record New Possession Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [modalProjectId, setModalProjectId] = useState("");
  const [newParcelId, setNewParcelId] = useState("");
  const [newAuthority, setNewAuthority] = useState("");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newStatus, setNewStatus] = useState<"taken" | "recorded">("taken");

  const loadPossessions = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (projectFilter !== "all") qs.set("projectId", projectFilter);
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const res = await apiFetch<{
        possessions: PossessionItem[];
        aggregates: typeof aggregates;
        projects: Array<{ id: string; code: string; name: string; authorityName?: string }>;
        availableParcels: AvailableParcel[];
      }>(`/api/possessions?${qs.toString()}`);

      setPossessions(res.possessions);
      setAggregates(res.aggregates);
      setProjects(res.projects || []);
      setAvailableParcels(res.availableParcels);
      setErrorMsg(null);
      setSelectedCertificate((prev) =>
        prev ? res.possessions.find((p) => p.id === prev.id) || null : null
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load possession records");
    } finally {
      setLoading(false);
    }
  }, [projectFilter, searchTerm, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => void loadPossessions(), 150);
    return () => clearTimeout(t);
  }, [loadPossessions]);

  const formatDate = (isoString?: string) => {
    if (!isoString) return "—";
    return new Date(isoString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const resolveAuthorityFor = (projId: string, parcelObj?: AvailableParcel | null) =>
    parcelObj?.authorityName ||
    projects.find((pr) => pr.id === projId)?.authorityName ||
    "Implementing Authority";

  const openCreateModal = () => {
    const defaultProjId =
      projectFilter !== "all"
        ? projectFilter
        : availableParcels[0]?.projectId || projects[0]?.id || "";
    setModalProjectId(defaultProjId);
    const scoped = availableParcels.filter((p) => !defaultProjId || p.projectId === defaultProjId);
    const firstParcel = scoped[0] || null;
    setNewParcelId(firstParcel?.id || "");
    setNewAuthority(resolveAuthorityFor(defaultProjId, firstParcel));
    setNewDate(new Date().toISOString().slice(0, 10));
    setNewStatus("taken");
    setErrorMsg(null);
    setShowCreateModal(true);
  };

  const handleCreatePossession = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      if (!newParcelId) throw new Error("Select a compensated parcel before recording possession.");
      await apiFetch("/api/possessions", {
        method: "POST",
        body: JSON.stringify({
          projectId: modalProjectId || undefined,
          parcelId: newParcelId,
          authority: newAuthority.trim() || undefined,
          possessionDate: newDate,
          status: newStatus,
        }),
      });
      setShowCreateModal(false);
      await loadPossessions();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to record possession");
    } finally {
      setBusy(false);
    }
  };

  const handleMarkTaken = async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/possessions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "taken" }),
      });
      await loadPossessions();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update possession status");
    } finally {
      setBusy(false);
    }
  };

  const handleExportLog = () => {
    const qs = new URLSearchParams({ format: "csv" });
    if (projectFilter !== "all") qs.set("projectId", projectFilter);
    if (searchTerm.trim()) qs.set("search", searchTerm.trim());
    if (statusFilter !== "all") qs.set("status", statusFilter);
    window.open(`/api/possessions?${qs.toString()}`, "_blank");
  };

  const takenPct =
    aggregates.totalPossessions > 0
      ? ((aggregates.takenCount / aggregates.totalPossessions) * 100).toFixed(1)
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
            <Landmark className="w-6 h-6 text-[#ABFF02]" />
            Possession Records
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Manage physical land possession, transfer of titles, and regulatory authority handovers.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportLog}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary"
          >
            <Download className="w-4 h-4" />
            Export Log
          </button>
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary"
          >
            <ShieldCheck className="w-4 h-4" />
            Record New Possession
          </button>
        </div>
      </motion.div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 text-xs flex justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline">Dismiss</button>
        </div>
      )}

      <motion.div variants={itemVars}>
        <AcquisitionFlowBar currentStage="possession" />
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Map className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total Parcels Handed Over</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{aggregates.totalPossessions}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Legally transferred to authorities</p>
        </div>

        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <ShieldCheck className="w-16 h-16 text-[#ABFF02]" />
          </div>
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1">Physical Possession Taken</p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{aggregates.takenCount}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary">{takenPct}% of total transfers</p>
        </div>

        <div className="bg-[#5DFBC1]/5 backdrop-blur-md border border-[#5DFBC1]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <FileText className="w-16 h-16 text-[#5DFBC1]" />
          </div>
          <p className="text-[10px] font-mono text-[#5DFBC1]/70 uppercase tracking-widest mb-1">Possession Recorded</p>
          <h3 className="text-2xl font-medium text-[#5DFBC1] font-secondary">{aggregates.recordedCount}</h3>
          <p className="text-xs text-[#5DFBC1]/50 mt-2 font-secondary">Documented, pending physical handover</p>
        </div>
      </motion.div>

      {/* Main Table */}
      <motion.div variants={itemVars} className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between bg-white/[0.02]">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by code, parcel, owner, or authority..."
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
              <option value="taken">Physical Possession Taken</option>
              <option value="recorded">Recorded in Registry</option>
              <option value="pending">Pending</option>
              <option value="disputed">Disputed</option>
            </select>
          </div>
        </div>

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
              {loading && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/50 text-sm font-secondary">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Loading possession ledger...
                  </td>
                </tr>
              )}
              {!loading &&
                groupByProject(possessions).map((group) => (
                  <React.Fragment key={group.projectId}>
                    <tr className="bg-[#ABFF02]/[0.04] border-y border-[#ABFF02]/15">
                      <td colSpan={6} className="px-4 py-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#ABFF02] font-secondary tracking-wide">
                            Project: {group.projectName}
                          </span>
                          <span className="text-[11px] font-mono text-white/50">
                            {group.projectCode ? `${group.projectCode} • ` : ""}
                            {group.items.length} possession record(s)
                          </span>
                        </div>
                      </td>
                    </tr>
                    {group.items.map((poss) => (
                      <tr key={poss.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
                              <Landmark className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-sm font-mono text-white block">{poss.code}</span>
                              {poss.certificateNumber && (
                                <span className="text-[10px] font-mono text-white/40">{poss.certificateNumber}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-white font-secondary bg-white/5 px-2 py-0.5 rounded w-fit border border-white/10">
                              {poss.plotNo ? `Plot ${poss.plotNo} (${poss.parcelCode})` : poss.parcelCode}
                            </span>
                            <span className="text-xs text-white/40 mt-1 truncate max-w-[180px]">
                              {poss.ownerName}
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
                          <span className="text-sm text-white/60 font-mono">{formatDate(poss.possessionDate)}</span>
                        </td>
                        <td className="p-4">
                          {poss.status === "taken" ? (
                            <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#ABFF02]/10 border border-[#ABFF02]/20 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider w-fit">
                              <CheckCircle2 className="w-3 h-3" /> Taken
                            </span>
                          ) : poss.status === "disputed" ? (
                            <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-mono uppercase tracking-wider w-fit">
                              <AlertCircle className="w-3 h-3" /> Disputed
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#5DFBC1]/10 border border-[#5DFBC1]/20 text-[#5DFBC1] text-[10px] font-mono uppercase tracking-wider w-fit">
                              <FileText className="w-3 h-3" /> {poss.status}
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => setSelectedCertificate(poss)}
                            className="text-xs text-[#ABFF02] opacity-80 group-hover:opacity-100 transition-opacity hover:underline font-secondary flex items-center justify-end gap-1 ml-auto"
                          >
                            <FileText className="w-3.5 h-3.5" /> View Certificate
                          </button>
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                ))}

              {!loading && possessions.length === 0 && (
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

      {/* CERTIFICATE MODAL */}
      <AnimatePresence>
        {selectedCertificate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedCertificate(null)} />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex items-start justify-between p-6 border-b border-white/5 bg-black/20">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-[#5DFBC1]/10 border border-[#5DFBC1]/20 flex items-center justify-center text-[#5DFBC1]">
                    <Stamp className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white">Certificate of Possession</h2>
                    <p className="text-sm text-white/50 mt-1 font-mono">
                      {selectedCertificate.certificateNumber || selectedCertificate.code} • {selectedCertificate.projectName}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedCertificate(null)}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 overflow-y-auto bg-white/[0.02]">
                <div className="border-2 border-white/10 p-8 rounded bg-black/20 relative overflow-hidden">
                  <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                    <ShieldCheck className="w-96 h-96" />
                  </div>

                  <div className="text-center mb-8">
                    <h3 className="text-2xl font-serif text-white uppercase tracking-widest border-b border-white/10 pb-4 inline-block">
                      Official Handover Record
                    </h3>
                  </div>

                  <div className="space-y-5 relative z-10">
                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Date of Record</span>
                      <span className="text-sm font-mono text-white/90">
                        {new Date(selectedCertificate.possessionDate).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Acquired Parcel</span>
                      <span className="text-sm font-mono text-[#ABFF02] bg-[#ABFF02]/10 px-2 py-0.5 rounded border border-[#ABFF02]/20">
                        {selectedCertificate.parcelCode} • Survey {selectedCertificate.surveyNumber}
                      </span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Area & Locality</span>
                      <span className="text-sm font-secondary text-white/90">
                        {selectedCertificate.areaAcres.toFixed(2)} acres — {selectedCertificate.locality}
                      </span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Original Owner</span>
                      <span className="text-sm font-secondary text-white/90">{selectedCertificate.ownerName}</span>
                    </div>

                    <div className="flex justify-between items-end border-b border-white/5 pb-2">
                      <span className="text-xs font-mono text-white/40 uppercase tracking-widest">Handover Authority</span>
                      <span className="text-sm font-secondary text-white/90 font-medium">
                        {selectedCertificate.authority}
                      </span>
                    </div>

                    <div className="mt-8 p-4 bg-[#5DFBC1]/5 border border-[#5DFBC1]/20 rounded text-sm text-[#5DFBC1]/80 font-secondary leading-relaxed italic text-center">
                      &ldquo;This document certifies that physical and legal possession of the aforementioned land parcel has been successfully transferred to the designated authority free from all encumbrances, pursuant to the Land Acquisition Act.&rdquo;
                    </div>

                    <div className="flex justify-between items-center mt-10 pt-6">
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
                <button
                  onClick={() => setSelectedCertificate(null)}
                  className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors"
                >
                  Close
                </button>
                {selectedCertificate.status !== "taken" && (
                  <button
                    disabled={busy}
                    onClick={() => void handleMarkTaken(selectedCertificate.id)}
                    className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-medium rounded-lg text-sm transition-colors disabled:opacity-50"
                  >
                    Mark Physical Possession Taken
                  </button>
                )}
                <a
                  href={`/api/possessions/${selectedCertificate.id}/certificate`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-white text-black hover:bg-white/90 font-medium rounded-lg text-sm transition-colors flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RECORD POSSESSION MODAL */}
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
              onSubmit={handleCreatePossession}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-lg bg-[#0a1414] border border-white/10 rounded-2xl p-6 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#ABFF02]" /> Record New Land Possession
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
                  value={modalProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setModalProjectId(pid);
                    const nextParcel = availableParcels.find((p) => !pid || p.projectId === pid) || null;
                    setNewParcelId(nextParcel?.id || "");
                    setNewAuthority(resolveAuthorityFor(pid, nextParcel));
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
                  Select Compensated Parcel
                </label>
                <select
                  required
                  value={newParcelId}
                  onChange={(e) => {
                    const chosenId = e.target.value;
                    setNewParcelId(chosenId);
                    const chosenParcel = availableParcels.find((p) => p.id === chosenId) || null;
                    setNewAuthority(resolveAuthorityFor(modalProjectId, chosenParcel));
                  }}
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                >
                  {availableParcels
                    .filter((p) => !modalProjectId || p.projectId === modalProjectId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.plotNo ? `Plot ${p.plotNo} (${p.code})` : p.code} — {p.ownerName}
                        {p.compCode ? ` [${p.compCode}]` : ""}
                      </option>
                    ))}
                </select>
                {availableParcels.filter((p) => !modalProjectId || p.projectId === modalProjectId).length === 0 && (
                  <p className="text-[11px] text-[#FB6B3C] mt-1.5">
                    Only parcels with disbursed compensation appear here. Complete Compensation disbursement first.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-mono text-white/50 uppercase">
                    Receiving Authority / Agency
                  </label>
                  <span className="text-[10px] font-mono text-[#ABFF02]">
                    Fetched from Project
                  </span>
                </div>
                <input
                  readOnly
                  value={newAuthority}
                  className="w-full p-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white/90 cursor-default"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Possession Date</label>
                  <input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Initial Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as any)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="taken">Physical Possession Taken</option>
                    <option value="recorded">Recorded in Registry</option>
                  </select>
                </div>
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
                  disabled={busy || availableParcels.length === 0}
                  className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-semibold rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Record Handover
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
