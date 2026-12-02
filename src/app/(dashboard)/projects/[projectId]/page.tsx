"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Users,
  Map,
  FileText,
  BrainCircuit,
  IndianRupee,
  Activity,
  CheckCircle2,
  Search,
  Download,
  ExternalLink,
  Plus,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { NumberCounter } from "@/components/animations/NumberCounter";
import { formatCurrency } from "@/lib/utils";
import { ApiClientError, apiFetch } from "@/lib/api-client";

const tabs = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "parcels", label: "Parcels", icon: MapPin },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "ai-analysis", label: "AI Analysis", icon: BrainCircuit },
  { id: "compensation", label: "Compensation", icon: IndianRupee },
  { id: "families", label: "Families", icon: Users },
];

const PARCEL_STATUSES = [
  "identified",
  "verified",
  "notified",
  "acquired",
  "compensated",
  "possession",
  "closed",
  "disputed",
];

interface ProjectDetailPayload {
  project: {
    id: string;
    code: string;
    name: string;
    status: string;
    district: string;
    state: string;
    startDate: string;
    description: string;
    totalArea: number;
    areaAcquired: number;
    budget: number;
    budgetSpent: number;
    parcelsCount: number;
    familiesAffected: number;
    organization: { name: string };
  };
  proposals: Array<{
    id: string;
    code: string;
    title: string;
    description: string;
    landRequirement: number;
    status: string;
    submittedBy: string;
    submittedAt: string | null;
  }>;
  parcels: Array<{
    id: string;
    code: string;
    locality: string;
    surveyNumber: string;
    type: string;
    area: string;
    areaAcres: number;
    gisCalculatedAcres: number | null;
    status: string;
    owner: string;
    aadharVerified: boolean;
  }>;
  documents: Array<{
    id: string;
    code: string;
    name: string;
    type: string;
    uploadedBy: string;
    date: string;
    aiStatus: string;
  }>;
  aiFindings: Array<{
    id: string;
    code: string;
    severity: string;
    title: string;
    desc: string;
    status: string;
    docId: string;
  }>;
  compensation: Array<{
    id: string;
    code: string;
    parcelId: string;
    ownerName: string;
    assessedAmount: number;
    disbursedAmount: number;
    status: string;
    method: string;
    utrNumber: string | null;
  }>;
  families: Array<{
    id: string;
    code: string;
    headOfFamily: string;
    members: number;
    address: string;
    rrStatus: string;
    compensationStatus: string;
    parcelCode: string | null;
  }>;
  recentUpdates: Array<{
    id: string;
    title: string;
    action: string;
    userName: string;
    time: string;
  }>;
}

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = params?.projectId;

  const [activeTab, setActiveTab] = useState("overview");
  const [data, setData] = useState<ProjectDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [parcelSearch, setParcelSearch] = useState("");
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [proposalTitle, setProposalTitle] = useState("");
  const [proposalAcres, setProposalAcres] = useState("");
  const [proposalDesc, setProposalDesc] = useState("");

  const loadProject = useCallback(async () => {
    if (!projectId) return;
    try {
      const res = await apiFetch<ProjectDetailPayload>(`/api/projects/${projectId}`);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const handleParcelStatusChange = async (parcelId: string, status: string) => {
    setActionBusy(parcelId);
    try {
      await apiFetch(`/api/parcels/${parcelId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadProject();
    } catch (err) {
      alert(err instanceof ApiClientError ? err.message : "Failed to update parcel status.");
    } finally {
      setActionBusy(null);
    }
  };

  const handleProposalTransition = async (proposalId: string, nextStatus: string) => {
    setActionBusy(proposalId);
    try {
      await apiFetch(`/api/proposals/${proposalId}/transition`, {
        method: "PATCH",
        body: JSON.stringify({ nextStatus }),
      });
      await loadProject();
    } catch (err) {
      alert(err instanceof ApiClientError ? err.message : "Unable to transition proposal.");
    } finally {
      setActionBusy(null);
    }
  };

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setActionBusy("new-proposal");
    try {
      await apiFetch(`/api/projects/${data.project.id}/proposals`, {
        method: "POST",
        body: JSON.stringify({
          title: proposalTitle.trim(),
          landRequirement: Number(proposalAcres),
          description: proposalDesc.trim(),
          submitImmediately: true,
        }),
      });
      setShowProposalForm(false);
      setProposalTitle("");
      setProposalAcres("");
      setProposalDesc("");
      await loadProject();
    } catch (err) {
      alert(err instanceof ApiClientError ? err.message : "Unable to create proposal.");
    } finally {
      setActionBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 pb-12">
        <div className="h-44 rounded-2xl bg-black/40 border border-white/10 animate-pulse" />
        <div className="h-96 rounded-2xl bg-black/40 border border-white/10 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-4 text-white">
        <Link href="/projects" className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white">
          <ArrowLeft className="w-4 h-4" /> Back to Projects
        </Link>
        <div className="p-8 rounded-2xl bg-black/40 border border-red-500/30 text-red-300">
          {error || "Project not found."}
        </div>
      </div>
    );
  }

  const { project, parcels, documents, aiFindings, compensation, families, proposals, recentUpdates } = data;
  const progressPercent =
    project.totalArea > 0
      ? Math.min(100, Math.round((project.areaAcquired / project.totalArea) * 100))
      : 0;

  const filteredParcels = parcels.filter(
    (pc) =>
      pc.code.toLowerCase().includes(parcelSearch.toLowerCase()) ||
      pc.owner.toLowerCase().includes(parcelSearch.toLowerCase()) ||
      pc.surveyNumber.toLowerCase().includes(parcelSearch.toLowerCase())
  );

  return (
    <div className="space-y-6 pb-12 font-primary">
      <Link
        href="/projects"
        className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        Back to Projects
      </Link>

      {/* Header Card */}
      <div className="bg-black/40 backdrop-blur-md rounded-2xl p-6 md:p-8 border border-white/10 shadow-2xl flex flex-col lg:flex-row lg:items-start justify-between gap-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#ABFF02]/5 rounded-full blur-[80px] pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <h1 className="text-2xl md:text-3xl font-bold text-white">{project.name}</h1>
            <div className="px-3 py-1 bg-[#ABFF02]/20 border border-[#ABFF02]/30 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider rounded-full flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-[#ABFF02] rounded-full animate-pulse" />
              {project.status}
            </div>
            <span className="text-xs font-mono text-white/30">{project.code}</span>
          </div>

          <p className="text-white/60 max-w-3xl mb-6 text-sm leading-relaxed">{project.description}</p>

          <div className="flex flex-wrap gap-4 text-xs font-mono text-white/50">
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 px-3 py-2 rounded-lg">
              <MapPin className="w-4 h-4 text-[#FB6B3C]" />
              {project.district}, {project.state}
            </div>
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 px-3 py-2 rounded-lg">
              <Calendar className="w-4 h-4 text-[#5DFBC1]" />
              Started: {new Date(project.startDate).toLocaleDateString("en-IN")}
            </div>
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 px-3 py-2 rounded-lg">
              Agency: {project.organization.name}
            </div>
          </div>
        </div>

        <div className="lg:min-w-[280px] shrink-0 relative z-10">
          <div className="bg-white/5 border border-white/10 p-5 rounded-xl">
            <div className="text-xs font-mono text-white/50 mb-2 uppercase tracking-wider">
              Acquisition Progress
            </div>
            <div className="flex items-end gap-2 mb-3">
              <span className="text-3xl font-bold text-white">
                <NumberCounter value={progressPercent} />%
              </span>
              <span className="text-xs mb-1.5 text-white/40">
                ({project.areaAcquired} / {project.totalArea} acres)
              </span>
            </div>
            <div className="w-full bg-black/50 rounded-full h-1.5 overflow-hidden border border-white/5">
              <div
                className="bg-[#ABFF02] h-full rounded-full transition-all duration-700 ease-out shadow-[0_0_10px_rgba(171,255,2,0.5)]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto hide-scrollbar gap-2 border-b border-white/10 pb-px">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                isActive
                  ? "border-[#ABFF02] text-[#ABFF02] bg-[#ABFF02]/5"
                  : "border-transparent text-white/50 hover:text-white hover:bg-white/5"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px] mt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: "Total Budget",
                      value: `₹${(project.budget / 1e7).toFixed(1)} Cr`,
                      desc: "Allocated",
                    },
                    {
                      label: "Budget Utilized",
                      value: `₹${(project.budgetSpent / 1e7).toFixed(1)} Cr`,
                      desc: `${project.budget > 0 ? Math.round((project.budgetSpent / project.budget) * 100) : 0}% Spent`,
                    },
                    {
                      label: "Total Parcels",
                      value: project.parcelsCount,
                      desc: `${parcels.length} mapped in GIS`,
                    },
                    {
                      label: "Families Affected",
                      value: project.familiesAffected,
                      desc: `${families.length} profiled`,
                    },
                  ].map((stat, i) => (
                    <div
                      key={i}
                      className="bg-black/40 backdrop-blur-md p-5 rounded-xl border border-white/10 hover:border-white/20 transition-colors"
                    >
                      <div className="text-xs font-mono text-white/50 mb-1 uppercase">{stat.label}</div>
                      <div className="text-2xl font-semibold text-white mb-1">{stat.value}</div>
                      <div className="text-xs text-[#5DFBC1]">{stat.desc}</div>
                    </div>
                  ))}
                </div>

                {/* Proposals Workflow */}
                <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-white">Acquisition Proposals &amp; Approvals</h3>
                    <button
                      onClick={() => setShowProposalForm((s) => !s)}
                      className="px-3 py-1.5 rounded-lg bg-[#ABFF02]/10 border border-[#ABFF02]/30 text-[#ABFF02] text-xs font-medium flex items-center gap-1.5 hover:bg-[#ABFF02]/20"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Proposal
                    </button>
                  </div>

                  {showProposalForm && (
                    <form
                      onSubmit={handleCreateProposal}
                      className="mb-5 p-4 rounded-xl bg-white/5 border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3"
                    >
                      <input
                        type="text"
                        placeholder="Proposal title"
                        value={proposalTitle}
                        onChange={(e) => setProposalTitle(e.target.value)}
                        className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                        required
                      />
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Land requirement (acres)"
                        value={proposalAcres}
                        onChange={(e) => setProposalAcres(e.target.value)}
                        className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Scope description"
                        value={proposalDesc}
                        onChange={(e) => setProposalDesc(e.target.value)}
                        className="bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                        required
                      />
                      <div className="md:col-span-3 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowProposalForm(false)}
                          className="px-3 py-1.5 text-xs text-white/60"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={actionBusy === "new-proposal"}
                          className="px-4 py-1.5 rounded-lg bg-[#ABFF02] text-black text-xs font-semibold"
                        >
                          Submit Proposal
                        </button>
                      </div>
                    </form>
                  )}

                  {proposals.length === 0 ? (
                    <p className="text-sm text-white/40">No formal proposals submitted yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {proposals.map((pr) => (
                        <div
                          key={pr.id}
                          className="p-4 rounded-xl bg-white/5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-xs font-mono text-white/40">{pr.code}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#ABFF02]/10 text-[#ABFF02] border border-[#ABFF02]/20">
                                {pr.status}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-white">{pr.title}</p>
                            <p className="text-xs text-white/50 mt-0.5">
                              {pr.landRequirement} acres • By {pr.submittedBy}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {pr.status === "draft" && (
                              <button
                                disabled={actionBusy === pr.id}
                                onClick={() => handleProposalTransition(pr.id, "submitted")}
                                className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs text-white"
                              >
                                Submit
                              </button>
                            )}
                            {(pr.status === "submitted" || pr.status === "under-verification") && (
                              <button
                                disabled={actionBusy === pr.id}
                                onClick={() => handleProposalTransition(pr.id, "verified")}
                                className="px-3 py-1.5 rounded bg-[#5DFBC1]/20 hover:bg-[#5DFBC1]/30 text-xs text-[#5DFBC1]"
                              >
                                Verify
                              </button>
                            )}
                            {(pr.status === "verified" || pr.status === "under-approval") && (
                              <button
                                disabled={actionBusy === pr.id}
                                onClick={() => handleProposalTransition(pr.id, "approved")}
                                className="px-3 py-1.5 rounded bg-[#ABFF02]/20 hover:bg-[#ABFF02]/30 text-xs text-[#ABFF02]"
                              >
                                Approve
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <Link
                    href={`/map?projectId=${project.id}`}
                    className="lg:col-span-2 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 hover:border-[#ABFF02]/40 p-1 flex flex-col relative overflow-hidden min-h-[320px] group"
                  >
                    <div className="absolute top-4 left-4 z-10 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-[#ABFF02] animate-pulse" />
                      <span className="text-xs font-mono text-white/80">
                        Open Live WebGIS ({parcels.length} parcels)
                      </span>
                    </div>
                    <div className="w-full h-full bg-[#031010] rounded-lg relative overflow-hidden flex flex-col items-center justify-center p-8 text-center">
                      <Map className="w-16 h-16 text-[#ABFF02]/30 group-hover:text-[#ABFF02]/60 transition-colors mb-3" />
                      <span className="text-sm text-white/70">
                        Click to inspect {project.name} parcels in WebGIS
                      </span>
                    </div>
                  </Link>

                  <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-6">
                    <h3 className="font-semibold text-white mb-6 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#FB6B3C]" /> Recent Updates
                    </h3>
                    <div className="space-y-4">
                      {recentUpdates.length === 0 ? (
                        <p className="text-xs text-white/40">No recent audit activity recorded.</p>
                      ) : (
                        recentUpdates.map((item) => (
                          <div key={item.id} className="p-3 rounded-lg border border-white/5 bg-white/5">
                            <p className="font-medium text-white text-xs mb-1">{item.title}</p>
                            <p className="text-[11px] text-white/40 font-mono">
                              {item.userName} • {new Date(item.time).toLocaleDateString("en-IN")}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "parcels" && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 overflow-hidden">
                <div className="p-4 border-b border-white/5 flex items-center justify-between gap-4">
                  <h3 className="text-white font-medium">
                    Land Parcels Database ({filteredParcels.length})
                  </h3>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input
                      type="text"
                      value={parcelSearch}
                      onChange={(e) => setParcelSearch(e.target.value)}
                      placeholder="Search parcels..."
                      className="bg-white/5 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-sm text-white focus:border-[#ABFF02] outline-none"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm whitespace-nowrap">
                    <thead className="bg-white/5 border-b border-white/10">
                      <tr>
                        <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Parcel ID</th>
                        <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Owner</th>
                        <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Type &amp; Area</th>
                        <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Status</th>
                        <th className="px-6 py-4"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredParcels.map((parcel) => (
                        <tr key={parcel.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                          <td className="px-6 py-4 text-white font-mono">
                            <div>{parcel.code}</div>
                            <div className="text-[10px] text-white/40">{parcel.surveyNumber}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-white">{parcel.owner}</div>
                            {parcel.aadharVerified && (
                              <div className="text-[10px] text-[#5DFBC1] flex items-center gap-1 mt-0.5">
                                <CheckCircle2 className="w-3 h-3" /> KYC Verified
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-white">{parcel.area}</div>
                            <div className="text-white/40 text-xs">
                              {parcel.type}
                              {parcel.gisCalculatedAcres !== null &&
                                ` • GIS: ${parcel.gisCalculatedAcres.toFixed(2)} ac`}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <select
                              value={parcel.status}
                              disabled={actionBusy === parcel.id}
                              onChange={(e) => handleParcelStatusChange(parcel.id, e.target.value)}
                              className="px-2.5 py-1 rounded text-xs border border-white/10 bg-[#071e1e] text-white/90 capitalize"
                            >
                              {PARCEL_STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Link
                              href={`/map?projectId=${project.id}&search=${encodeURIComponent(parcel.code)}`}
                              className="text-[#ABFF02] text-xs hover:underline inline-flex items-center gap-1 ml-auto"
                            >
                              <ExternalLink className="w-3 h-3" /> View GIS
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "ai-analysis" && (
              <div className="space-y-4">
                <div className="bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 rounded-xl p-5 flex items-start gap-4">
                  <BrainCircuit className="w-6 h-6 text-[#FB6B3C] mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[#FB6B3C] font-semibold mb-1">Agentic AI Scanner Active</h3>
                    <p className="text-sm text-white/70">
                      Cross-references uploaded legal documents with GIS topological data and database records.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {aiFindings.length === 0 ? (
                    <div className="p-8 bg-black/40 border border-white/10 rounded-xl text-sm text-white/50">
                      No AI discrepancies flagged for this project yet.
                    </div>
                  ) : (
                    aiFindings.map((finding) => (
                      <div
                        key={finding.id}
                        className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-5 flex flex-col md:flex-row gap-4 justify-between items-start"
                      >
                        <div>
                          <div className="flex items-center gap-3 mb-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border ${
                                finding.severity === "CRITICAL"
                                  ? "bg-red-500/20 text-red-400 border-red-500/30"
                                  : finding.severity === "HIGH"
                                    ? "bg-orange-500/20 text-orange-400 border-orange-500/30"
                                    : "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                              }`}
                            >
                              {finding.severity}
                            </span>
                            <h4 className="text-white font-medium">{finding.title}</h4>
                            <span className="text-[10px] font-mono uppercase text-white/40">
                              ({finding.status})
                            </span>
                          </div>
                          <p className="text-sm text-white/60 mb-3">{finding.desc}</p>
                          <div className="text-xs font-mono text-white/40">Ref: {finding.docId}</div>
                        </div>
                        <Link
                          href="/ai-review"
                          className="shrink-0 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm text-white transition-colors"
                        >
                          Review Issue
                        </Link>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === "documents" && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-6">
                {documents.length === 0 ? (
                  <p className="text-sm text-white/40">No documents uploaded for this project yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {documents.map((doc) => (
                      <div key={doc.id} className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col">
                        <div className="flex items-start justify-between mb-4">
                          <div className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-[#5DFBC1]">
                            <FileText className="w-5 h-5" />
                          </div>
                          <span
                            className={`text-[10px] font-mono px-2 py-1 rounded border capitalize ${
                              doc.aiStatus === "verified"
                                ? "bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]"
                                : doc.aiStatus === "flagged"
                                  ? "bg-[#FB6B3C]/10 border-[#FB6B3C]/30 text-[#FB6B3C]"
                                  : "bg-white/5 border-white/10 text-white/50"
                            }`}
                          >
                            AI: {doc.aiStatus}
                          </span>
                        </div>
                        <h4 className="text-sm text-white font-medium mb-1 truncate">{doc.name}</h4>
                        <p className="text-xs font-mono text-white/40 mb-4">{doc.type}</p>

                        <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between">
                          <div className="text-[10px] text-white/40">
                            {doc.date} • {doc.uploadedBy}
                          </div>
                          <Link href="/documents" className="text-white/40 hover:text-white transition-colors">
                            <Download className="w-4 h-4" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "compensation" && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 overflow-hidden">
                <div className="p-4 border-b border-white/10 flex justify-between items-center">
                  <h3 className="text-white font-medium">Project Compensation Awards ({compensation.length})</h3>
                  <Link href="/compensation" className="text-xs text-[#ABFF02] hover:underline">
                    Open Full Compensation Ledger →
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 border-b border-white/10 text-xs font-mono text-white/50 uppercase">
                      <tr>
                        <th className="px-6 py-3">Award ID</th>
                        <th className="px-6 py-3">Parcel</th>
                        <th className="px-6 py-3">Beneficiary</th>
                        <th className="px-6 py-3 text-right">Assessed</th>
                        <th className="px-6 py-3 text-right">Disbursed</th>
                        <th className="px-6 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {compensation.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-white/40">
                            No compensation awards recorded yet.
                          </td>
                        </tr>
                      ) : (
                        compensation.map((c) => (
                          <tr key={c.id} className="hover:bg-white/5">
                            <td className="px-6 py-3 font-mono text-white">{c.code}</td>
                            <td className="px-6 py-3 font-mono text-white/70">{c.parcelId}</td>
                            <td className="px-6 py-3 text-white">{c.ownerName}</td>
                            <td className="px-6 py-3 text-right font-mono text-white">
                              {formatCurrency(c.assessedAmount)}
                            </td>
                            <td className="px-6 py-3 text-right font-mono text-[#ABFF02]">
                              {formatCurrency(c.disbursedAmount)}
                            </td>
                            <td className="px-6 py-3 capitalize font-mono text-xs text-white/80">
                              {c.status}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "families" && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 overflow-hidden">
                <div className="p-4 border-b border-white/10 flex justify-between items-center">
                  <h3 className="text-white font-medium">Affected Households ({families.length})</h3>
                  <Link href="/families" className="text-xs text-[#ABFF02] hover:underline">
                    Open Families &amp; R&amp;R Registry →
                  </Link>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-white/5 border-b border-white/10 text-xs font-mono text-white/50 uppercase">
                      <tr>
                        <th className="px-6 py-3">Family ID</th>
                        <th className="px-6 py-3">Head of Family</th>
                        <th className="px-6 py-3">Members</th>
                        <th className="px-6 py-3">Parcel</th>
                        <th className="px-6 py-3">R&amp;R Status</th>
                        <th className="px-6 py-3">Compensation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {families.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="p-8 text-center text-white/40">
                            No affected families registered for this project yet.
                          </td>
                        </tr>
                      ) : (
                        families.map((f) => (
                          <tr key={f.id} className="hover:bg-white/5">
                            <td className="px-6 py-3 font-mono text-white/70">{f.code}</td>
                            <td className="px-6 py-3 text-white font-medium">{f.headOfFamily}</td>
                            <td className="px-6 py-3 font-mono text-white">{f.members}</td>
                            <td className="px-6 py-3 font-mono text-white/70">{f.parcelCode || "—"}</td>
                            <td className="px-6 py-3 capitalize font-mono text-xs text-[#5DFBC1]">
                              {f.rrStatus.replace("-", " ")}
                            </td>
                            <td className="px-6 py-3 capitalize font-mono text-xs text-white/80">
                              {f.compensationStatus}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
