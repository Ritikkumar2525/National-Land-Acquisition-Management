"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  Building2,
  Map,
  Users,
  IndianRupee,
  FileText,
  Activity,
  BrainCircuit,
  Plus,
  X,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Search,
  Loader2,
} from "lucide-react";
import { NumberCounter } from "@/components/animations/NumberCounter";
import { ApiClientError, apiFetch } from "@/lib/api-client";

interface OverviewKPI {
  key: string;
  label: string;
  value: number;
  unit?: string;
  trend: string;
  color: string;
  details: Array<Record<string, string>>;
}

interface OverviewDiscrepancy {
  id: string;
  code: string;
  projectId: string;
  project: string;
  issue: string;
  severity: string;
  description: string;
  recommendation: string;
  docRef: string;
  docName: string;
  gisRef: string;
}

interface OverviewResponse {
  kpis: OverviewKPI[];
  statusData: Array<{ name: string; value: number; color: string }>;
  monthlyProgress: Array<{ name: string; acquired: number }>;
  discrepancies: OverviewDiscrepancy[];
  recentActivity: Array<{
    id: string;
    action: string;
    module: string;
    user: string;
    details: string;
    timestamp: string;
  }>;
}

const KPI_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  projects: Building2,
  land: Map,
  families: Users,
  compensation: IndianRupee,
};

function formatTimeAgo(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function DashboardPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalContent, setModalContent] = useState<{
    type: "proposal" | "metric" | "discrepancy";
    data?: any;
  } | null>(null);
  const [metricSearch, setMetricSearch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [proposalForm, setProposalForm] = useState({
    name: "",
    state: "Maharashtra",
    district: "",
    totalArea: "",
    budgetCrores: "",
    description: "",
  });

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiFetch<OverviewResponse>("/api/dashboard/overview");
      setData(res);
    } catch (err) {
      console.error("Failed to load overview:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const stagger = {
    animate: { transition: { staggerChildren: 0.08 } },
  };
  const item = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  };

  const closeModal = () => {
    setModalContent(null);
    setMetricSearch("");
    setFormError(null);
  };

  const handleProposalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const area = Number(proposalForm.totalArea);
      const budgetInr = Number(proposalForm.budgetCrores || 0) * 1e7;
      await apiFetch("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          name: proposalForm.name.trim(),
          state: proposalForm.state,
          district: proposalForm.district.trim() || "Central District",
          totalArea: area,
          budget: budgetInr,
          description: proposalForm.description.trim(),
          createInitialProposal: true,
        }),
      });
      setProposalForm({
        name: "",
        state: "Maharashtra",
        district: "",
        totalArea: "",
        budgetCrores: "",
        description: "",
      });
      closeModal();
      await loadOverview();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Failed to submit proposal.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveDiscrepancy = async (
    findingId: string,
    action: "accept_system" | "dismiss"
  ) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await apiFetch(`/api/ai/findings/${findingId}/resolve`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      closeModal();
      await loadOverview();
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : "Unable to update finding.");
    } finally {
      setSubmitting(false);
    }
  };

  const kpis = data?.kpis ?? [];
  const statusData = data?.statusData ?? [];
  const monthlyProgress = data?.monthlyProgress ?? [];
  const discrepancies = data?.discrepancies ?? [];
  const recentActivity = data?.recentActivity ?? [];

  return (
    <div className="relative">
      <motion.div
        className="space-y-6 text-white pb-12"
        variants={stagger}
        initial="initial"
        animate="animate"
      >
        {/* Header */}
        <motion.div variants={item} className="flex justify-between items-end">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#ABFF02]/10 border border-[#ABFF02]/20 rounded-full mb-4">
              <Activity className="w-4 h-4 text-[#ABFF02]" />
              <span className="text-xs font-mono text-[#ABFF02] uppercase tracking-wider">
                Live Telemetry
              </span>
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">Command Center</h1>
            <p className="text-white/50 text-sm max-w-xl">
              Real-time overview of national land acquisition progress, AI discrepancies, and fiscal metrics.
            </p>
          </div>

          <button
            onClick={() => setModalContent({ type: "proposal" })}
            className="hidden md:flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-4 py-2 rounded-lg font-medium transition-all shadow-[0_0_15px_rgba(171,255,2,0.1)] active:scale-95"
          >
            <Plus className="w-5 h-5" />
            New Proposal
          </button>
        </motion.div>

        {loading && !data ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-36 rounded-xl bg-black/40 border border-white/10 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Grid */}
            <motion.div variants={item} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {kpis.map((kpi) => {
                const Icon = KPI_ICONS[kpi.key] || Building2;
                return (
                  <div
                    key={kpi.key}
                    onClick={() => setModalContent({ type: "metric", data: kpi })}
                    className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 hover:border-white/20 transition-all relative overflow-hidden group cursor-pointer active:scale-[0.98]"
                  >
                    <div
                      className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none"
                      style={{
                        background: `radial-gradient(circle at top right, ${kpi.color}, transparent)`,
                      }}
                    />

                    <div className="flex justify-between items-start mb-4 relative z-10">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center border border-white/10 bg-white/5"
                        style={{ color: kpi.color }}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex items-center gap-1 text-xs font-mono px-2 py-1 rounded bg-white/5 border border-white/5 text-white/70">
                        <span style={{ color: kpi.color }}>{kpi.trend}</span>
                      </div>
                    </div>

                    <div className="space-y-1 relative z-10">
                      <h3 className="text-white/50 text-sm font-medium">{kpi.label}</h3>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-semibold text-white">
                          <NumberCounter value={kpi.value} />
                        </span>
                        {kpi.unit && (
                          <span className="text-sm font-mono text-white/40">{kpi.unit}</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </motion.div>

            {/* Charts Row */}
            <motion.div variants={item} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6">
                <h3 className="text-lg font-medium text-white mb-6">
                  Acquired Parcel Area by Timeline (Acres)
                </h3>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyProgress}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" vertical={false} />
                      <XAxis dataKey="name" stroke="#ffffff50" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#ffffff50" fontSize={12} tickLine={false} axisLine={false} />
                      <RechartsTooltip
                        cursor={{ fill: "#ffffff05" }}
                        contentStyle={{
                          backgroundColor: "#052424",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: "8px",
                          color: "#fff",
                        }}
                        itemStyle={{ color: "#ABFF02" }}
                      />
                      <Bar dataKey="acquired" fill="#ABFF02" radius={[4, 4, 0, 0]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6">
                <h3 className="text-lg font-medium text-white mb-6">Project Status</h3>
                <div className="h-[300px] w-full flex flex-col items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={5}
                        dataKey="value"
                        stroke="none"
                      >
                        {statusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#052424",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: "8px",
                          color: "#fff",
                        }}
                      />
                      <Legend
                        verticalAlign="bottom"
                        height={36}
                        iconType="circle"
                        formatter={(value) => (
                          <span style={{ color: "rgba(255,255,255,0.7)", fontSize: "13px" }}>
                            {value}
                          </span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </motion.div>

            {/* Activity / AI Findings Row */}
            <motion.div variants={item} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-black/40 backdrop-blur-md border border-[#FB6B3C]/30 rounded-xl p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
                  <BrainCircuit className="w-32 h-32 text-[#FB6B3C]" />
                </div>
                <h3 className="text-lg font-medium text-white mb-2 flex items-center gap-2">
                  <BrainCircuit className="w-5 h-5 text-[#FB6B3C]" />
                  Agentic AI Discrepancies
                </h3>
                <p className="text-sm text-white/50 mb-6">
                  {discrepancies.length} open{" "}
                  {discrepancies.length === 1 ? "mismatch requires" : "mismatches require"} human review.
                </p>

                <div className="space-y-3 relative z-10">
                  {discrepancies.length === 0 ? (
                    <div className="p-6 text-center rounded-lg bg-white/5 border border-white/10 text-sm text-[#5DFBC1]">
                      All flagged AI discrepancies have been resolved.
                    </div>
                  ) : (
                    discrepancies.map((finding) => (
                      <div
                        key={finding.id}
                        onClick={() => setModalContent({ type: "discrepancy", data: finding })}
                        className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-lg hover:border-[#FB6B3C]/40 transition-colors cursor-pointer group active:scale-[0.99]"
                      >
                        <div>
                          <p className="text-sm font-medium text-white mb-1 group-hover:text-[#FB6B3C] transition-colors">
                            {finding.issue}
                          </p>
                          <p className="text-xs text-white/50 font-mono">
                            {finding.project} • {finding.docRef}
                          </p>
                        </div>
                        <div className="px-2 py-1 bg-[#FB6B3C]/20 border border-[#FB6B3C]/40 text-[#FB6B3C] text-[10px] uppercase tracking-wider font-mono rounded">
                          {finding.severity}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6">
                <h3 className="text-lg font-medium text-white mb-6">Recent Activity</h3>
                <div className="space-y-5">
                  {recentActivity.map((act) => {
                    const Icon =
                      act.module === "compensation"
                        ? IndianRupee
                        : act.module === "gis"
                          ? Map
                          : FileText;
                    return (
                      <div key={act.id} className="flex items-start gap-4">
                        <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-white/70" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-white truncate">{act.details}</p>
                          <p className="text-xs text-white/40 mt-1">
                            By <span className="text-white/70">{act.user}</span> •{" "}
                            {formatTimeAgo(act.timestamp)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </motion.div>

      {/* MODALS OVERLAY */}
      <AnimatePresence>
        {modalContent && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between p-6 border-b border-white/5">
                <h2 className="text-xl font-semibold text-white">
                  {modalContent.type === "proposal" && "Create New Proposal"}
                  {modalContent.type === "metric" && `${modalContent.data.label} Details`}
                  {modalContent.type === "discrepancy" && "Resolve AI Discrepancy"}
                </h2>
                <button
                  onClick={closeModal}
                  className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto">
                {formError && (
                  <div className="mb-4 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                    {formError}
                  </div>
                )}

                {modalContent.type === "proposal" && (
                  <form className="space-y-5" onSubmit={handleProposalSubmit}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">Project Name</label>
                        <input
                          type="text"
                          value={proposalForm.name}
                          onChange={(e) => setProposalForm((p) => ({ ...p, name: e.target.value }))}
                          className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]"
                          placeholder="e.g. Highway Exp Phase 3"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">State / Region</label>
                        <select
                          value={proposalForm.state}
                          onChange={(e) => setProposalForm((p) => ({ ...p, state: e.target.value }))}
                          className="w-full bg-[#0a1414] border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]"
                          required
                        >
                          <option value="Maharashtra">Maharashtra</option>
                          <option value="Gujarat">Gujarat</option>
                          <option value="Rajasthan">Rajasthan</option>
                          <option value="Haryana">Haryana</option>
                          <option value="Telangana">Telangana</option>
                          <option value="Uttar Pradesh">Uttar Pradesh</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">District</label>
                        <input
                          type="text"
                          value={proposalForm.district}
                          onChange={(e) => setProposalForm((p) => ({ ...p, district: e.target.value }))}
                          className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]"
                          placeholder="e.g. Gurugram"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">Target Area (Acres)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.1"
                          value={proposalForm.totalArea}
                          onChange={(e) => setProposalForm((p) => ({ ...p, totalArea: e.target.value }))}
                          className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]"
                          placeholder="0.00"
                          required
                        />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-xs font-mono text-white/50 uppercase">Estimated Budget (Cr)</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={proposalForm.budgetCrores}
                          onChange={(e) =>
                            setProposalForm((p) => ({ ...p, budgetCrores: e.target.value }))
                          }
                          className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]"
                          placeholder="e.g. 45.0"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-mono text-white/50 uppercase">Description</label>
                      <textarea
                        rows={4}
                        value={proposalForm.description}
                        onChange={(e) =>
                          setProposalForm((p) => ({ ...p, description: e.target.value }))
                        }
                        className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]"
                        placeholder="Brief project justification..."
                        required
                      />
                    </div>
                    <div className="pt-4 flex justify-end gap-3 border-t border-white/5">
                      <button
                        type="button"
                        onClick={closeModal}
                        className="px-4 py-2 rounded-lg text-sm text-white/70 hover:bg-white/5"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-6 py-2 bg-[#ABFF02] hover:bg-[#bbf041] disabled:opacity-60 text-black text-sm font-medium rounded-lg flex items-center gap-2"
                      >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        Submit Proposal
                      </button>
                    </div>
                  </form>
                )}

                {modalContent.type === "metric" && modalContent.data?.details?.length > 0 && (
                  <div className="space-y-4">
                    <div className="relative mb-6">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                      <input
                        type="text"
                        value={metricSearch}
                        onChange={(e) => setMetricSearch(e.target.value)}
                        placeholder={`Search ${modalContent.data.label}...`}
                        className="w-full bg-white/5 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-white/30"
                      />
                    </div>
                    <div className="bg-white/5 border border-white/5 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 border-b border-white/5">
                          <tr>
                            {Object.keys(modalContent.data.details[0]).map((key) => (
                              <th key={key} className="p-3 text-xs font-mono text-white/50 uppercase">
                                {key}
                              </th>
                            ))}
                            <th className="p-3"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {modalContent.data.details
                            .filter((row: Record<string, string>) =>
                              !metricSearch
                                ? true
                                : Object.values(row)
                                    .join(" ")
                                    .toLowerCase()
                                    .includes(metricSearch.toLowerCase())
                            )
                            .map((row: Record<string, string>, i: number) => (
                              <tr
                                key={i}
                                className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors"
                              >
                                {Object.values(row).map((val, j) => (
                                  <td key={j} className="p-3 text-white/80">
                                    {val}
                                  </td>
                                ))}
                                <td className="p-3 text-right">
                                  <Link
                                    href={
                                      modalContent.data.key === "projects"
                                        ? `/projects/${row.id}`
                                        : modalContent.data.key === "land"
                                          ? `/map?search=${encodeURIComponent(row.id)}`
                                          : "/compensation"
                                    }
                                    className="text-white/40 hover:text-white inline-flex"
                                  >
                                    <ArrowRight className="w-4 h-4" />
                                  </Link>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {modalContent.type === "discrepancy" && modalContent.data && (
                  <div className="space-y-6">
                    <div className="flex items-start gap-4 p-4 bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 rounded-xl">
                      <AlertTriangle className="w-6 h-6 text-[#FB6B3C] shrink-0 mt-1" />
                      <div>
                        <h4 className="text-lg font-medium text-white mb-2">
                          {modalContent.data.issue}
                        </h4>
                        <p className="text-sm text-white/70 leading-relaxed">
                          {modalContent.data.description}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                        <p className="text-xs font-mono text-white/40 uppercase mb-1">
                          Document Reference
                        </p>
                        <p className="text-sm text-white font-mono">{modalContent.data.docRef}</p>
                        <Link
                          href="/documents"
                          className="mt-3 inline-block text-xs text-[#5DFBC1] hover:underline"
                        >
                          View Uploaded PDF
                        </Link>
                      </div>
                      <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                        <p className="text-xs font-mono text-white/40 uppercase mb-1">
                          WebGIS Reference
                        </p>
                        <p className="text-sm text-white font-mono">{modalContent.data.gisRef}</p>
                        <Link
                          href={`/map?projectId=${modalContent.data.projectId}`}
                          className="mt-3 inline-block text-xs text-[#5DFBC1] hover:underline"
                        >
                          View on Map
                        </Link>
                      </div>
                    </div>

                    <div className="pt-4 flex justify-end gap-3 border-t border-white/5 mt-4">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleResolveDiscrepancy(modalContent.data.id, "dismiss")}
                        className="px-4 py-2 rounded-lg text-sm text-white/70 hover:bg-white/5 disabled:opacity-50"
                      >
                        Ignore
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() =>
                          handleResolveDiscrepancy(modalContent.data.id, "accept_system")
                        }
                        className="px-6 py-2 bg-[#FB6B3C] hover:bg-[#ff865e] disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Resolve Discrepancy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
