"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Search, Plus, MapPin, Users, IndianRupee, Calendar, Filter, ArrowRight, FolderKanban } from "lucide-react";
import Link from "next/link";
import { formatNumber, formatCurrency } from "@/lib/utils";
import { mockProjects } from "@/lib/mock-data";

const statusColors: Record<string, { bg: string, text: string, border: string }> = {
  active: { bg: "bg-[#ABFF02]/10", text: "text-[#ABFF02]", border: "border-[#ABFF02]/20" },
  "in-progress": { bg: "bg-[#5DFBC1]/10", text: "text-[#5DFBC1]", border: "border-[#5DFBC1]/20" },
  "under-review": { bg: "bg-[#FB6B3C]/10", text: "text-[#FB6B3C]", border: "border-[#FB6B3C]/20" },
  approved: { bg: "bg-white/10", text: "text-white", border: "border-white/20" },
  draft: { bg: "bg-white/5", text: "text-white/50", border: "border-white/10" },
};

export default function ProjectsPage() {
  const [search, setSearch] = useState("");

  const containerVars = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const itemVars = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
  };

  return (
    <motion.div
      className="space-y-8 text-white pb-12"
      variants={containerVars}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={itemVars} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#ABFF02]/10 border border-[#ABFF02]/20 rounded-full mb-4">
            <FolderKanban className="w-4 h-4 text-[#ABFF02]" />
            <span className="text-xs font-mono text-[#ABFF02] uppercase tracking-wider">
              Project Portfolio
            </span>
          </div>
          <h1 className="text-3xl font-medium text-white mb-2 font-secondary">Acquisition Projects</h1>
          <p className="text-white/50 text-sm max-w-xl">
            Manage, track, and review all active land acquisition pipelines and their operational statuses.
          </p>
        </div>
        <button className="flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-4 py-2.5 rounded-lg text-sm font-medium transition-all shadow-[0_0_15px_rgba(171,255,2,0.1)]">
          <Plus className="w-5 h-5" />
          Create Project
        </button>
      </motion.div>

      {/* Filters & Search */}
      <motion.div variants={itemVars} className="flex flex-col md:flex-row gap-4 bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-lg">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search projects by name, ID, or location..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:ring-1 focus:ring-[#ABFF02]/50 focus:border-[#ABFF02]/50 outline-none transition-all font-secondary"
          />
        </div>
        <div className="flex items-center gap-3">
          <select className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer appearance-none font-secondary min-w-[140px]">
            <option value="" className="bg-[#052424]">All Statuses</option>
            <option value="active" className="bg-[#052424]">Active</option>
            <option value="under-review" className="bg-[#052424]">Under Review</option>
            <option value="draft" className="bg-[#052424]">Draft</option>
          </select>
          <button className="flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/10 py-2 px-3 rounded-lg text-sm text-white transition-colors">
            <Filter className="w-4 h-4 text-white/70" />
            <span className="hidden sm:inline font-secondary">Sort</span>
          </button>
        </div>
      </motion.div>

      {/* Projects Grid */}
      <motion.div variants={itemVars} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {mockProjects.map((project) => {
          const status = project.status.toLowerCase();
          const badgeStyle = statusColors[status] || statusColors.draft;
          const progressPercent = (project.acquiredArea / project.totalArea) * 100;

          return (
            <Link key={project.id} href={`/projects/${project.id}`}>
              <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6 hover:border-white/30 hover:shadow-[0_0_30px_rgba(255,255,255,0.05)] transition-all group h-full flex flex-col relative overflow-hidden">
                {/* Status bar top */}
                <div 
                  className="absolute top-0 left-0 w-full h-1"
                  style={{ backgroundColor: status === 'active' || status === 'in-progress' ? '#ABFF02' : status === 'under-review' ? '#FB6B3C' : '#ffffff20' }}
                />

                <div className="flex justify-between items-start mb-4">
                  <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded text-[10px] font-mono uppercase tracking-wider border ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}>
                    <span className={`w-1.5 h-1.5 rounded-full bg-current`} />
                    {project.status.replace('-', ' ')}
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
                  {/* Progress Bar */}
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

                  {/* Metrics Grid */}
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
          );
        })}
      </motion.div>
    </motion.div>
  );
}
