"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Plus,
  MapPin,
  Users,
  IndianRupee,
  Calendar,
  Filter,
  ArrowRight,
  FolderKanban,
  X,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { ApiClientError, apiFetch } from "@/lib/api-client";

interface ProjectCardItem {
  id: string;
  code: string;
  name: string;
  description: string;
  state: string;
  district: string;
  status: string;
  totalArea: number;
  acquiredArea: number;
  totalFamilies: number;
  totalCompensation: number;
  createdAt: string;
}

interface OrganizationOption {
  id: string;
  name: string;
  type: string;
}

const statusColors: Record<string, { bg: string; text: string; border: string }> = {
  active: { bg: "bg-[#ABFF02]/10", text: "text-[#ABFF02]", border: "border-[#ABFF02]/20" },
  "in-progress": { bg: "bg-[#5DFBC1]/10", text: "text-[#5DFBC1]", border: "border-[#5DFBC1]/20" },
  "under-review": { bg: "bg-[#FB6B3C]/10", text: "text-[#FB6B3C]", border: "border-[#FB6B3C]/20" },
  approved: { bg: "bg-white/10", text: "text-white", border: "border-white/20" },
  completed: { bg: "bg-[#5DFBC1]/10", text: "text-[#5DFBC1]", border: "border-[#5DFBC1]/20" },
  draft: { bg: "bg-white/5", text: "text-white/50", border: "border-white/10" },
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectCardItem[]>([]);
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const q = sp.get("search");
    if (q) setSearch(q);
  }, []);
  const [sortBy, setSortBy] = useState<"newest" | "area" | "budget" | "progress">("newest");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    state: "Haryana",
    district: "",
    totalArea: "",
    budgetCrores: "",
    organizationId: "",
    description: "",
  });

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("status", statusFilter);
      qs.set("sort", sortBy);

      const res = await apiFetch<{
        projects: ProjectCardItem[];
        organizations: OrganizationOption[];
      }>(`/api/projects?${qs.toString()}`);

      setProjects(res.projects);
      setOrganizations(res.organizations);
      if (!form.organizationId && res.organizations.length > 0) {
        setForm((prev) => ({ ...prev, organizationId: res.organizations[0].id }));
      }
    } catch (err) {
      console.error("Failed to load projects:", err);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sortBy, form.organizationId]);

  useEffect(() => {
    const timer = setTimeout(loadProjects, 180);
    return () => clearTimeout(timer);
  }, [loadProjects]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      await apiFetch("/api/projects", {
        method: "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          state: form.state.trim(),
          district: form.district.trim(),
          totalArea: Number(form.totalArea),
          budget: Number(form.budgetCrores || 0) * 1e7,
          organizationId: form.organizationId || undefined,
          description: form.description.trim(),
          createInitialProposal: false,
        }),
      });
      setIsCreateOpen(false);
      setForm((prev) => ({
        ...prev,
        name: "",
        district: "",
        totalArea: "",
        budgetCrores: "",
        description: "",
      }));
      await loadProjects();
    } catch (err) {
      setCreateError(err instanceof ApiClientError ? err.message : "Failed to create project.");
    } finally {
      setCreating(false);
    }
  };

  const containerVars = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.06 } },
  };

  const itemVars = {
    hidden: { opacity: 0, y: 16 },
    show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  };

  return (
    <div className="space-y-8 text-white pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#ABFF02]/10 border border-[#ABFF02]/20 rounded-full mb-4">
            <FolderKanban className="w-4 h-4 text-[#ABFF02]" />
            <span className="text-xs font-mono text-[#ABFF02] uppercase tracking-wider">
              Project Portfolio
            </span>
          </div>
          <h1 className="text-3xl font-medium text-white mb-2 font-secondary">
            Acquisition Projects
          </h1>
          <p className="text-white/50 text-sm max-w-xl">
            Manage, track, and review all active land acquisition pipelines and their operational statuses.
          </p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-4 py-2.5 rounded-lg text-sm font-medium transition-all shadow-[0_0_15px_rgba(171,255,2,0.1)]"
        >
          <Plus className="w-5 h-5" />
          Create Project
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row gap-4 bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-lg">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search projects by name, code, district, or state..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:ring-1 focus:ring-[#ABFF02]/50 focus:border-[#ABFF02]/50 outline-none transition-all font-secondary"
          />
        </div>
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer appearance-none font-secondary min-w-[150px]"
          >
            <option value="" className="bg-[#052424]">All Statuses</option>
            <option value="active" className="bg-[#052424]">Active</option>
            <option value="in-progress" className="bg-[#052424]">In Progress</option>
            <option value="under-review" className="bg-[#052424]">Under Review</option>
            <option value="approved" className="bg-[#052424]">Approved</option>
            <option value="draft" className="bg-[#052424]">Draft</option>
          </select>
          <button
            type="button"
            onClick={() =>
              setSortBy((prev) =>
                prev === "newest"
                  ? "area"
                  : prev === "area"
                    ? "budget"
                    : prev === "budget"
                      ? "progress"
                      : "newest"
              )
            }
            className="flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/10 py-2 px-3 rounded-lg text-sm text-white transition-colors"
          >
            <Filter className="w-4 h-4 text-white/70" />
            <span className="hidden sm:inline font-secondary capitalize">Sort: {sortBy}</span>
          </button>
        </div>
      </div>

      {/* Projects Grid */}
      {loading && projects.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 rounded-xl bg-black/40 border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-black/40 border border-white/10 rounded-xl p-12 text-center text-white/50">
          No acquisition projects match your filters.
        </div>
      ) : (
        <motion.div
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          variants={containerVars}
          initial="hidden"
          animate="show"
        >
          {projects.map((project) => {
            const status = project.status.toLowerCase();
            const badgeStyle = statusColors[status] || statusColors.draft;
            const progressPercent =
              project.totalArea > 0
                ? Math.min(100, (project.acquiredArea / project.totalArea) * 100)
                : 0;

            return (
              <motion.div key={project.id} variants={itemVars}>
                <Link href={`/projects/${project.id}`}>
                  <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/30 hover:shadow-[0_0_30px_rgba(255,255,255,0.05)] transition-all group h-full flex flex-col relative overflow-hidden">
                    <div
                      className="absolute top-0 left-0 w-full h-1"
                      style={{
                        backgroundColor:
                          status === "active" || status === "in-progress"
                            ? "#ABFF02"
                            : status === "under-review"
                              ? "#FB6B3C"
                              : "#ffffff20",
                      }}
                    />

                    <div className="flex justify-between items-start mb-4">
                      <div
                        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-mono uppercase tracking-wider border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {project.status.replace("-", " ")}
                      </div>
                      <span className="flex items-center gap-1 text-xs text-white/40 font-mono">
                        <Calendar className="w-3 h-3" />
                        {new Date(project.createdAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>

                    <h3 className="font-medium text-lg leading-tight mb-2 text-white group-hover:text-[#ABFF02] transition-colors font-secondary">
                      {project.name}
                    </h3>
                    <p className="text-sm text-white/50 mb-6 flex items-center gap-1 font-secondary">
                      <MapPin className="w-3.5 h-3.5" />
                      {project.district}, {project.state}
                    </p>

                    <div className="mt-auto space-y-5">
                      <div>
                        <div className="flex justify-between text-xs mb-1 font-mono">
                          <span className="text-white/50">Acquisition</span>
                          <span className="text-white">{progressPercent.toFixed(1)}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#ABFF02] rounded-full"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
                        <div>
                          <div className="flex items-center gap-1 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">
                            <Users className="w-3 h-3" /> Families
                          </div>
                          <div className="font-secondary font-medium text-white text-sm">
                            {formatNumber(project.totalFamilies)}
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-1 text-[10px] font-mono text-white/40 uppercase tracking-wider mb-1">
                            <IndianRupee className="w-3 h-3" /> Budget
                          </div>
                          <div className="font-secondary font-medium text-white text-sm">
                            {formatCurrency(project.totalCompensation)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="absolute bottom-6 right-6 opacity-0 translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#ABFF02]">
                      <ArrowRight className="w-5 h-5" />
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Create Project Modal */}
      <AnimatePresence>
        {isCreateOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setIsCreateOpen(false)}
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 16 }}
              className="relative w-full max-w-xl bg-[#0a1414] border border-white/10 rounded-2xl p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
                <h2 className="text-xl font-semibold text-white">Create Acquisition Project</h2>
                <button
                  onClick={() => setIsCreateOpen(false)}
                  className="p-2 text-white/50 hover:text-white rounded-full bg-white/5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {createError && (
                <div className="mb-4 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateProject} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-mono text-white/50 uppercase">Project Name</label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. Gurugram Orbital Rail Corridor"
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-white/50 uppercase">State</label>
                    <input
                      type="text"
                      value={form.state}
                      onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-white/50 uppercase">District</label>
                    <input
                      type="text"
                      value={form.district}
                      onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                      placeholder="e.g. Gurugram"
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-white/50 uppercase">Total Area (Acres)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={form.totalArea}
                      onChange={(e) => setForm((f) => ({ ...f, totalArea: e.target.value }))}
                      placeholder="120.5"
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-white/50 uppercase">Budget (Crores ₹)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={form.budgetCrores}
                      onChange={(e) => setForm((f) => ({ ...f, budgetCrores: e.target.value }))}
                      placeholder="50"
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      required
                    />
                  </div>
                  {organizations.length > 0 && (
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-mono text-white/50 uppercase">Implementing Agency</label>
                      <select
                        value={form.organizationId}
                        onChange={(e) => setForm((f) => ({ ...f, organizationId: e.target.value }))}
                        className="w-full bg-[#052424] border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      >
                        {organizations.map((org) => (
                          <option key={org.id} value={org.id}>
                            {org.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-xs font-mono text-white/50 uppercase">Description</label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="Corridor alignment scope and acquisition objective..."
                      className="w-full bg-white/5 border border-white/10 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-[#ABFF02]"
                      required
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsCreateOpen(false)}
                    className="px-4 py-2 text-sm text-white/70 hover:bg-white/5 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-5 py-2 bg-[#ABFF02] hover:bg-[#bbf041] disabled:opacity-60 text-black font-medium text-sm rounded-lg flex items-center gap-2"
                  >
                    {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                    Create Project
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
