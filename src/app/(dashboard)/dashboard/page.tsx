"use client";

import React from "react";
import { motion } from "framer-motion";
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
} from "lucide-react";
import { NumberCounter } from "@/components/animations/NumberCounter";

// Mock Data
const kpis = [
  {
    label: "Total Projects",
    value: 12,
    trend: "+2",
    icon: Building2,
    color: "#ABFF02", // Lime
  },
  {
    label: "Land Acquired",
    value: 3245,
    unit: "Acres",
    trend: "+12%",
    icon: Map,
    color: "#5DFBC1", // Cyan-ish Accent
  },
  {
    label: "Families Affected",
    value: 1847,
    trend: "+45",
    icon: Users,
    color: "#FB6B3C", // Orange
  },
  {
    label: "Compensation",
    value: 284.5,
    unit: "Cr",
    trend: "+5%",
    icon: IndianRupee,
    color: "#ABFF02",
  },
];

const statusData = [
  { name: "Planning", value: 4, color: "#FB6B3C" },
  { name: "Acquisition", value: 5, color: "#ABFF02" },
  { name: "Completed", value: 3, color: "#5DFBC1" },
];

const monthlyProgress = [
  { name: "Jan", acquired: 120 },
  { name: "Feb", acquired: 180 },
  { name: "Mar", acquired: 240 },
  { name: "Apr", acquired: 450 },
  { name: "May", acquired: 600 },
  { name: "Jun", acquired: 850 },
];

export default function DashboardPage() {
  const stagger = {
    animate: { transition: { staggerChildren: 0.1 } },
  };
  const item = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  return (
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
          <h1 className="text-3xl font-medium text-white mb-2 font-secondary">
            Command Center
          </h1>
          <p className="text-white/50 text-sm max-w-xl">
            Real-time overview of national land acquisition progress, AI discrepancies, and fiscal metrics.
          </p>
        </div>

        <button className="hidden md:flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-4 py-2 rounded-lg font-medium transition-all shadow-[0_0_15px_rgba(171,255,2,0.1)]">
          <Plus className="w-5 h-5" />
          New Proposal
        </button>
      </motion.div>

      {/* KPI Grid */}
      <motion.div variants={item} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 hover:border-white/20 transition-all relative overflow-hidden group"
            >
              {/* Subtle hover gradient */}
              <div 
                className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none" 
                style={{ background: `radial-gradient(circle at top right, ${kpi.color}, transparent)` }} 
              />
              
              <div className="flex justify-between items-start mb-4">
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
              
              <div className="space-y-1">
                <h3 className="text-white/50 text-sm font-medium">{kpi.label}</h3>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-semibold font-secondary text-white">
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
        {/* Bar Chart */}
        <div className="lg:col-span-2 bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6">
          <h3 className="text-lg font-medium text-white mb-6">Monthly Land Acquisition (Acres)</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyProgress}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff15" vertical={false} />
                <XAxis 
                  dataKey="name" 
                  stroke="#ffffff50" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                />
                <YAxis 
                  stroke="#ffffff50" 
                  fontSize={12} 
                  tickLine={false} 
                  axisLine={false} 
                  tickFormatter={(value) => `${value}`}
                />
                <RechartsTooltip
                  cursor={{ fill: '#ffffff05' }}
                  contentStyle={{ 
                    backgroundColor: '#052424', 
                    border: '1px solid rgba(255,255,255,0.1)', 
                    borderRadius: '8px',
                    color: '#fff'
                  }}
                  itemStyle={{ color: '#ABFF02' }}
                />
                <Bar 
                  dataKey="acquired" 
                  fill="#ABFF02" 
                  radius={[4, 4, 0, 0]} 
                  barSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Pie Chart */}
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
                    backgroundColor: '#052424', 
                    border: '1px solid rgba(255,255,255,0.1)', 
                    borderRadius: '8px',
                    color: '#fff'
                  }}
                />
                <Legend 
                  verticalAlign="bottom" 
                  height={36} 
                  iconType="circle"
                  formatter={(value, entry: any) => (
                    <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: '13px' }}>{value}</span>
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
          <p className="text-sm text-white/50 mb-6">2 critical mismatches require human review.</p>
          
          <div className="space-y-3 relative z-10">
            {[
              { project: "NH-48 Expansion", issue: "Land area mismatch (842.6 vs 800 acres)", severity: "Critical" },
              { project: "Metro Line 3", issue: "Missing signature on Form-C", severity: "High" },
            ].map((finding, idx) => (
              <div key={idx} className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-lg hover:border-white/20 transition-colors cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-white mb-1">{finding.issue}</p>
                  <p className="text-xs text-white/50 font-mono">{finding.project}</p>
                </div>
                <div className="px-2 py-1 bg-[#FB6B3C]/20 border border-[#FB6B3C]/40 text-[#FB6B3C] text-[10px] uppercase tracking-wider font-mono rounded">
                  {finding.severity}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-6">
          <h3 className="text-lg font-medium text-white mb-6">Recent Activity</h3>
          <div className="space-y-6">
            {[
              { action: "Proposal Submitted", user: "Ritik Kumar", time: "2 hours ago", icon: FileText },
              { action: "Compensation Disbursed", user: "Finance Dept", time: "5 hours ago", icon: IndianRupee },
              { action: "New Parcel Added", user: "GIS Team", time: "1 day ago", icon: Map },
            ].map((act, idx) => {
              const Icon = act.icon;
              return (
                <div key={idx} className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-white/70" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-white">{act.action}</p>
                    <p className="text-xs text-white/40 mt-1">
                      By <span className="text-white/70">{act.user}</span> • {act.time}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
