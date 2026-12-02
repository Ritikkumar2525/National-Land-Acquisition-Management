"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Search,
  Filter,
  Home,
  UserPlus,
  MapPin,
  CheckCircle2,
  FileText,
  Activity,
  Download,
  X,
  Briefcase,
  GraduationCap,
  Loader2,
  Plus,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { groupByProject } from "@/lib/group-by-project";
import { AcquisitionFlowBar } from "@/components/workflow/AcquisitionFlowBar";

interface FamilyMemberItem {
  id: string;
  name: string;
  relation: string;
  age: number | null;
  occupationSkill: string | null;
}

interface FamilyItem {
  id: string;
  code: string;
  projectId: string;
  projectCode?: string;
  projectName: string;
  parcelId: string | null;
  parcelCode: string | null;
  plotNo?: string | null;
  surveyNumber?: string | null;
  headOfFamily: string;
  members: number;
  address: string;
  rrStatus: string;
  compensationStatus: string;
  housingPlotAllocation: string | null;
  skillProgramEnrolled: string | null;
  familyMembers: FamilyMemberItem[];
}

export default function FamiliesPage() {
  const [families, setFamilies] = useState<FamilyItem[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [parcels, setParcels] = useState<
    Array<{
      id: string;
      code: string;
      projectId: string;
      ownerName: string;
      plotNo?: string | null;
      surveyNumber?: string;
    }>
  >([]);
  const [aggregates, setAggregates] = useState({
    totalFamilies: 0,
    totalIndividuals: 0,
    rehabilitatedCount: 0,
    projectsCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [rrFilter, setRrFilter] = useState("all");
  const [selectedFamily, setSelectedFamily] = useState<FamilyItem | null>(null);
  const [statusUpdateVal, setStatusUpdateVal] = useState("");
  const [busy, setBusy] = useState(false);

  // Add Household Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addProjectId, setAddProjectId] = useState("");
  const [addParcelId, setAddParcelId] = useState("");
  const [addHead, setAddHead] = useState("");
  const [addMembersCount, setAddMembersCount] = useState("4");
  const [addAddress, setAddAddress] = useState("");
  const [addHousing, setAddHousing] = useState("");
  const [addSkill, setAddSkill] = useState("");
  const [depName, setDepName] = useState("");
  const [depRelation, setDepRelation] = useState("Spouse");
  const [depAge, setDepAge] = useState("38");
  const [depSkill, setDepSkill] = useState("Homemaker");

  const loadFamilies = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (projectFilter !== "all") qs.set("projectId", projectFilter);
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      if (rrFilter !== "all") qs.set("rrStatus", rrFilter);
      const res = await apiFetch<{
        families: FamilyItem[];
        aggregates: typeof aggregates;
        projects: Array<{ id: string; code: string; name: string }>;
        parcels: Array<{
          id: string;
          code: string;
          projectId: string;
          ownerName: string;
          plotNo?: string | null;
          surveyNumber?: string;
        }>;
      }>(`/api/families?${qs.toString()}`);

      setFamilies(res.families);
      setAggregates(res.aggregates);
      setProjects(res.projects);
      setParcels(res.parcels);
      setErrorMsg(null);
      setSelectedFamily((prev) => {
        if (!prev) return null;
        const fresh = res.families.find((f) => f.id === prev.id) || null;
        if (fresh) setStatusUpdateVal(fresh.rrStatus);
        return fresh;
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load families");
    } finally {
      setLoading(false);
    }
  }, [projectFilter, searchTerm, rrFilter]);

  useEffect(() => {
    const t = setTimeout(() => void loadFamilies(), 150);
    return () => clearTimeout(t);
  }, [loadFamilies]);

  const handleOpenDossier = (fam: FamilyItem) => {
    setSelectedFamily(fam);
    setStatusUpdateVal(fam.rrStatus);
  };

  const handleUpdateStatus = async () => {
    if (!selectedFamily) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/api/families/${selectedFamily.id}`, {
        method: "PATCH",
        body: JSON.stringify({ rrStatus: statusUpdateVal }),
      });
      await loadFamilies();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update R&R status");
    } finally {
      setBusy(false);
    }
  };

  const openAddModal = () => {
    const initialProj =
      projectFilter !== "all" ? projectFilter : projects[0]?.id || "";
    setAddProjectId(initialProj);
    setAddParcelId("");
    setAddHead("");
    setAddMembersCount("4");
    setAddAddress("");
    setAddHousing("");
    setAddSkill("");
    setDepName("");
    setErrorMsg(null);
    setShowAddModal(true);
  };

  const handleCreateFamily = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      const dependents = depName.trim()
        ? [
            {
              name: depName.trim(),
              relation: depRelation,
              age: Number(depAge || 35),
              occupationSkill: depSkill.trim() || undefined,
            },
          ]
        : undefined;

      await apiFetch("/api/families", {
        method: "POST",
        body: JSON.stringify({
          projectId: addProjectId,
          parcelId: addParcelId || null,
          headOfFamily: addHead.trim(),
          members: Number(addMembersCount || 1),
          address: addAddress.trim(),
          housingPlotAllocation: addHousing.trim() || undefined,
          skillProgramEnrolled: addSkill.trim() || undefined,
          dependents,
        }),
      });
      setShowAddModal(false);
      await loadFamilies();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to register household");
    } finally {
      setBusy(false);
    }
  };

  const handleExportRegistry = () => {
    const qs = new URLSearchParams({ format: "csv" });
    if (projectFilter !== "all") qs.set("projectId", projectFilter);
    if (searchTerm.trim()) qs.set("search", searchTerm.trim());
    if (rrFilter !== "all") qs.set("rrStatus", rrFilter);
    window.open(`/api/families?${qs.toString()}`, "_blank");
  };

  const rrCompletionPct =
    aggregates.totalFamilies > 0
      ? ((aggregates.rehabilitatedCount / aggregates.totalFamilies) * 100).toFixed(1)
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
            <Users className="w-6 h-6 text-[#ABFF02]" />
            Affected Families
          </h1>
          <p className="text-white/50 text-sm mt-1 font-secondary">
            Manage registries, household structures, and rehabilitation tracking.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportRegistry}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-lg transition-colors text-sm font-medium font-secondary"
          >
            <Download className="w-4 h-4" />
            Export Registry
          </button>
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black rounded-lg transition-colors text-sm font-semibold shadow-[0_0_15px_rgba(171,255,2,0.1)] font-secondary"
          >
            <UserPlus className="w-4 h-4" />
            Add Household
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
        <AcquisitionFlowBar currentStage="families" />
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Home className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Registered Households</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{aggregates.totalFamilies}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary flex items-center gap-1">
            <Activity className="w-3 h-3" /> Across {aggregates.projectsCount} active projects
          </p>
        </div>

        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Users className="w-16 h-16 text-white" />
          </div>
          <p className="text-[10px] font-mono text-white/50 uppercase tracking-widest mb-1">Total Individuals (PAHs)</p>
          <h3 className="text-2xl font-medium text-white font-secondary">{aggregates.totalIndividuals}</h3>
          <p className="text-xs text-white/40 mt-2 font-secondary">Project Affected Households</p>
        </div>

        <div className="bg-[#ABFF02]/5 backdrop-blur-md border border-[#ABFF02]/20 rounded-xl p-5 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <CheckCircle2 className="w-16 h-16 text-[#ABFF02]" />
          </div>
          <p className="text-[10px] font-mono text-[#ABFF02]/70 uppercase tracking-widest mb-1">Rehabilitated / Resettled</p>
          <h3 className="text-2xl font-medium text-[#ABFF02] font-secondary">{aggregates.rehabilitatedCount}</h3>
          <p className="text-xs text-[#ABFF02]/50 mt-2 font-secondary">{rrCompletionPct}% R&R completion rate</p>
        </div>
      </motion.div>

      {/* Main Table */}
      <motion.div variants={itemVars} className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-white/10 flex flex-col md:flex-row gap-4 justify-between bg-white/[0.02]">
          <div className="relative w-full md:w-96">
            <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by head of family, ID, or parcel..."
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
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={rrFilter}
              onChange={(e) => setRrFilter(e.target.value)}
              className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#ABFF02]/50 focus:ring-1 focus:ring-[#ABFF02]/50 transition-all font-secondary"
            >
              <option value="all">All R&R Statuses</option>
              <option value="identified">Identified</option>
              <option value="surveyed">Surveyed</option>
              <option value="plan-prepared">Plan Prepared</option>
              <option value="in-progress">In Progress</option>
              <option value="resettled">Resettled</option>
              <option value="rehabilitated">Rehabilitated</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-mono text-white/40 uppercase tracking-widest bg-white/[0.02]">
                <th className="p-4 font-normal">Head of Family</th>
                <th className="p-4 font-normal">Members</th>
                <th className="p-4 font-normal">Address / Locality</th>
                <th className="p-4 font-normal">Associated Parcel</th>
                <th className="p-4 font-normal">R&R Status</th>
                <th className="p-4 font-normal text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/50 text-sm font-secondary">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Loading affected families...
                  </td>
                </tr>
              )}
              {!loading &&
                groupByProject(families).map((group) => (
                  <React.Fragment key={group.projectId}>
                    <tr className="bg-[#ABFF02]/[0.04] border-y border-[#ABFF02]/15">
                      <td colSpan={6} className="px-4 py-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#ABFF02] font-secondary tracking-wide">
                            Project: {group.projectName}
                          </span>
                          <span className="text-[11px] font-mono text-white/50">
                            {group.projectCode ? `${group.projectCode} • ` : ""}
                            {group.items.length} household(s)
                          </span>
                        </div>
                      </td>
                    </tr>
                    {group.items.map((fam) => {
                      const isComplete = ["rehabilitated", "resettled", "completed"].includes(fam.rrStatus);
                      return (
                        <tr key={fam.id} className="hover:bg-white/[0.02] transition-colors group">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/60 font-mono text-xs">
                                {fam.headOfFamily.charAt(0)}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm font-medium text-white font-secondary">{fam.headOfFamily}</span>
                                <span className="text-xs text-white/40 font-mono mt-0.5">
                                  {fam.code} • {fam.projectName}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4">
                            <span className="text-sm text-white font-mono flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-white/40" />
                              {fam.members}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="text-sm text-white/70 font-secondary flex items-start gap-1.5 max-w-[220px] truncate">
                              <MapPin className="w-3.5 h-3.5 text-white/40 shrink-0 mt-0.5" />
                              <span className="truncate">{fam.address}</span>
                            </span>
                          </td>
                          <td className="p-4">
                            <span className="text-sm text-white/70 font-mono bg-white/5 px-2 py-1 rounded border border-white/10">
                              {fam.plotNo ? `Plot ${fam.plotNo}` : fam.parcelCode || "Unassigned"}
                            </span>
                          </td>
                          <td className="p-4">
                            <div className="flex flex-col gap-1.5">
                              <span
                                className={`w-fit flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-mono uppercase tracking-wider border ${
                                  isComplete
                                    ? "bg-[#ABFF02]/10 border-[#ABFF02]/20 text-[#ABFF02]"
                                    : "bg-white/5 border-white/10 text-white/60"
                                }`}
                              >
                                {isComplete ? <CheckCircle2 className="w-3 h-3" /> : <Activity className="w-3 h-3" />}
                                {fam.rrStatus.replace("-", " ")}
                              </span>
                              <span
                                className={`text-[9px] font-mono uppercase tracking-widest flex items-center gap-1 ${
                                  fam.compensationStatus === "disbursed" ? "text-[#ABFF02]/70" : "text-[#FB6B3C]/70"
                                }`}
                              >
                                Comp: {fam.compensationStatus}
                              </span>
                            </div>
                          </td>
                          <td className="p-4 text-right">
                            <button
                              onClick={() => handleOpenDossier(fam)}
                              className="text-xs text-[#ABFF02] opacity-80 group-hover:opacity-100 transition-opacity hover:underline font-secondary flex items-center justify-end gap-1 ml-auto"
                            >
                              <FileText className="w-3.5 h-3.5" /> Dossier
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}

              {!loading && families.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-white/40 font-secondary text-sm">
                    No family records found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* DOSSIER MODAL */}
      <AnimatePresence>
        {selectedFamily && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedFamily(null)} />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-3xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="flex flex-col md:flex-row items-start justify-between p-6 border-b border-white/5 bg-black/20 gap-4">
                <div className="flex gap-4 items-center">
                  <div className="w-14 h-14 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/80 font-mono text-2xl">
                    {selectedFamily.headOfFamily.charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                      {selectedFamily.headOfFamily}
                      <span className="px-2 py-0.5 rounded text-[10px] bg-white/10 text-white/60 border border-white/20 uppercase tracking-widest font-mono ml-2">
                        {selectedFamily.code}
                      </span>
                    </h2>
                    <p className="text-sm text-white/50 mt-1 flex items-center gap-2 font-secondary">
                      <MapPin className="w-3.5 h-3.5" /> {selectedFamily.address}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedFamily(null)}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Total Members</p>
                    <p className="text-2xl text-white font-medium flex items-center gap-2">
                      <Users className="w-5 h-5 text-white/40" /> {selectedFamily.members}
                    </p>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">Associated Parcel</p>
                    <p className="text-lg text-white font-mono mt-1">{selectedFamily.parcelCode || "Unassigned"}</p>
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                    <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">R&R Status</p>
                    <div className="mt-1 flex items-center gap-1.5 px-2 py-1 w-fit rounded bg-[#ABFF02]/10 border border-[#ABFF02]/20 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider">
                      <CheckCircle2 className="w-3 h-3" /> {selectedFamily.rrStatus.replace("-", " ")}
                    </div>
                  </div>
                </div>

                {/* Real DB Family Members */}
                <div className="bg-black/40 border border-white/10 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-white/5 bg-white/[0.02]">
                    <h3 className="text-sm font-medium text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#5DFBC1]" /> Dependents & Members
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/5 text-[10px] font-mono text-white/40 uppercase tracking-widest">
                          <th className="p-3 font-normal">Name</th>
                          <th className="p-3 font-normal">Relation</th>
                          <th className="p-3 font-normal">Age</th>
                          <th className="p-3 font-normal">Occupation/Skill</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {selectedFamily.familyMembers.map((m) => (
                          <tr key={m.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="p-3 text-sm text-white font-secondary">{m.name}</td>
                            <td className="p-3 text-sm text-white/60 font-secondary">{m.relation}</td>
                            <td className="p-3 text-sm text-white/60 font-mono">{m.age ?? "—"}</td>
                            <td className="p-3 text-sm text-white/60 font-secondary flex items-center gap-2">
                              {m.occupationSkill?.toLowerCase().includes("student") ||
                              m.occupationSkill?.toLowerCase().includes("school") ? (
                                <GraduationCap className="w-3.5 h-3.5" />
                              ) : (
                                <Briefcase className="w-3.5 h-3.5" />
                              )}
                              {m.occupationSkill || "—"}
                            </td>
                          </tr>
                        ))}
                        {selectedFamily.familyMembers.length === 0 && (
                          <tr>
                            <td colSpan={4} className="p-4 text-xs text-white/40 text-center">
                              No dependent details recorded yet.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* R&R Package */}
                <div className="bg-black/40 border border-white/10 rounded-xl p-5">
                  <h3 className="text-sm font-medium text-white mb-4">Rehabilitation & Resettlement Package</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg border border-[#5DFBC1]/20 bg-[#5DFBC1]/5">
                      <div className="flex items-center gap-2 mb-2">
                        <Home className="w-4 h-4 text-[#5DFBC1]" />
                        <h4 className="text-sm font-medium text-[#5DFBC1]">Housing Resettlement</h4>
                      </div>
                      <p className="text-xs text-white/70 font-secondary leading-relaxed">
                        {selectedFamily.housingPlotAllocation || "Pending resettlement plot allocation"}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg border border-white/10 bg-white/5">
                      <div className="flex items-center gap-2 mb-2">
                        <Briefcase className="w-4 h-4 text-white/60" />
                        <h4 className="text-sm font-medium text-white/80">Skill Development</h4>
                      </div>
                      <p className="text-xs text-white/70 font-secondary leading-relaxed">
                        {selectedFamily.skillProgramEnrolled || "Pending skill training enrollment"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t border-white/5 bg-black/20 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-white/50">Transition Status:</span>
                  <select
                    value={statusUpdateVal}
                    onChange={(e) => setStatusUpdateVal(e.target.value)}
                    className="bg-black/60 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="identified">Identified</option>
                    <option value="surveyed">Surveyed</option>
                    <option value="plan-prepared">Plan Prepared</option>
                    <option value="in-progress">In Progress</option>
                    <option value="resettled">Resettled</option>
                    <option value="rehabilitated">Rehabilitated</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => setSelectedFamily(null)}
                    className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors"
                  >
                    Close
                  </button>
                  <button
                    disabled={busy || statusUpdateVal === selectedFamily.rrStatus}
                    onClick={() => void handleUpdateStatus()}
                    className="px-4 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black font-medium rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Update R&R Status
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADD HOUSEHOLD MODAL */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
            <motion.form
              onSubmit={handleCreateFamily}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-xl bg-[#0a1414] border border-white/10 rounded-2xl p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#ABFF02]" /> Register Affected Household
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/60"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Project</label>
                  <select
                    required
                    value={addProjectId}
                    onChange={(e) => {
                      setAddProjectId(e.target.value);
                      setAddParcelId("");
                    }}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Associated Parcel (Optional)</label>
                  <select
                    value={addParcelId}
                    onChange={(e) => setAddParcelId(e.target.value)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="">None / Unassigned</option>
                    {parcels
                      .filter((pc) => !addProjectId || pc.projectId === addProjectId)
                      .map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {pc.plotNo ? `Plot ${pc.plotNo} (${pc.code})` : pc.code} — {pc.ownerName}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Head of Family</label>
                  <input
                    required
                    value={addHead}
                    onChange={(e) => setAddHead(e.target.value)}
                    placeholder="Full legal name"
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Members</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={40}
                    value={addMembersCount}
                    onChange={(e) => setAddMembersCount(e.target.value)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Residential Address</label>
                <input
                  required
                  value={addAddress}
                  onChange={(e) => setAddAddress(e.target.value)}
                  placeholder="House No, Village / Locality, District"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Housing Plot Allocation</label>
                  <input
                    value={addHousing}
                    onChange={(e) => setAddHousing(e.target.value)}
                    placeholder="e.g. Plot 22, Sector-4"
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Skill Program</label>
                  <input
                    value={addSkill}
                    onChange={(e) => setAddSkill(e.target.value)}
                    placeholder="e.g. ITI Vocational"
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-white/[0.03] border border-white/10 space-y-2">
                <p className="text-[10px] font-mono text-white/50 uppercase">Primary Dependent (Optional)</p>
                <div className="grid grid-cols-4 gap-2">
                  <input
                    value={depName}
                    onChange={(e) => setDepName(e.target.value)}
                    placeholder="Name"
                    className="col-span-2 p-2 bg-black/50 border border-white/10 rounded text-xs text-white"
                  />
                  <input
                    value={depRelation}
                    onChange={(e) => setDepRelation(e.target.value)}
                    placeholder="Relation"
                    className="p-2 bg-black/50 border border-white/10 rounded text-xs text-white"
                  />
                  <input
                    type="number"
                    value={depAge}
                    onChange={(e) => setDepAge(e.target.value)}
                    placeholder="Age"
                    className="p-2 bg-black/50 border border-white/10 rounded text-xs text-white font-mono"
                  />
                </div>
                <input
                  value={depSkill}
                  onChange={(e) => setDepSkill(e.target.value)}
                  placeholder="Occupation / Skill"
                  className="w-full p-2 bg-black/50 border border-white/10 rounded text-xs text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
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
                  Register Household
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
