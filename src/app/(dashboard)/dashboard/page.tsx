"use client";

import React, { useState } from "react";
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
  Search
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
    details: [
      { id: "PRJ-001", name: "NH-48 Expansion", status: "Active", progress: "85%" },
      { id: "PRJ-002", name: "Metro Line 3", status: "Planning", progress: "10%" },
      { id: "PRJ-003", name: "Solar Park Phase II", status: "Active", progress: "45%" },
    ]
  },
  {
    label: "Land Acquired",
    value: 3245,
    unit: "Acres",
    trend: "+12%",
    icon: Map,
    color: "#5DFBC1", // Cyan-ish Accent
    details: [
      { id: "LND-104", area: "450 Acres", region: "Maharashtra", status: "Acquired" },
      { id: "LND-105", area: "120 Acres", region: "Gujarat", status: "In Progress" },
      { id: "LND-106", area: "800 Acres", region: "Rajasthan", status: "Disputed" },
    ]
  },
  {
    label: "Families Affected",
    value: 1847,
    trend: "+45",
    icon: Users,
    color: "#FB6B3C", // Orange
    details: [
      { id: "FAM-991", name: "Sharma Family", location: "Block A", compensation: "Pending" },
      { id: "FAM-992", name: "Patel Family", location: "Block C", compensation: "Disbursed" },
      { id: "FAM-993", name: "Rao Family", location: "Block B", compensation: "Review" },
    ]
  },
  {
    label: "Compensation",
    value: 284.5,
    unit: "Cr",
    trend: "+5%",
    icon: IndianRupee,
    color: "#ABFF02",
    details: [
      { id: "TXN-881", amount: "45.2 Cr", beneficiary: "District Authority", date: "2026-09-20" },
      { id: "TXN-882", amount: "12.8 Cr", beneficiary: "Farmers Coop", date: "2026-09-21" },
      { id: "TXN-883", amount: "2.1 Cr", beneficiary: "Legal Fees", date: "2026-09-22" },
    ]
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

const discrepancies = [
  { 
    project: "NH-48 Expansion", 
    issue: "Land area mismatch (842.6 vs 800 acres)", 
    severity: "Critical",
    description: "The uploaded registry document indicates 842.6 acres, but the GIS boundaries drawn yield exactly 800 acres. This 42.6 acre discrepancy must be resolved before compensation calculation.",
    docRef: "DOC-REG-2026-891",
    gisRef: "POLY-48X"
  },
  { 
    project: "Metro Line 3", 
    issue: "Missing signature on Form-C", 
    severity: "High",
    description: "Form-C (Consent to Acquire) for Plot #442 appears to be missing the primary land owner's digital signature. AI confidence in signature detection is 0%.",
    docRef: "DOC-FRMC-2026-112",
    gisRef: "PLOT-442"
  },
];

export default function DashboardPage() {
  const [modalContent, setModalContent] = useState<{type: 'proposal' | 'metric' | 'discrepancy', data?: any} | null>(null);

  const stagger = {
    animate: { transition: { staggerChildren: 0.1 } },
  };
  const item = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.5 } },
  };

  const closeModal = () => setModalContent(null);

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
            <h1 className="text-3xl font-bold text-white mb-2">
              Command Center
            </h1>
            <p className="text-white/50 text-sm max-w-xl">
              Real-time overview of national land acquisition progress, AI discrepancies, and fiscal metrics.
            </p>
          </div>

          <button 
            onClick={() => setModalContent({ type: 'proposal' })}
            className="hidden md:flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-4 py-2 rounded-lg font-medium transition-all shadow-[0_0_15px_rgba(171,255,2,0.1)] active:scale-95"
          >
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
                onClick={() => setModalContent({ type: 'metric', data: kpi })}
                className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl p-5 hover:border-white/20 transition-all relative overflow-hidden group cursor-pointer active:scale-[0.98]"
              >
                {/* Subtle hover gradient */}
                <div 
                  className="absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity pointer-events-none" 
                  style={{ background: `radial-gradient(circle at top right, ${kpi.color}, transparent)` }} 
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
              {discrepancies.map((finding, idx) => (
                <div 
                  key={idx} 
                  onClick={() => setModalContent({ type: 'discrepancy', data: finding })}
                  className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-lg hover:border-[#FB6B3C]/40 transition-colors cursor-pointer group active:scale-[0.99]"
                >
                  <div>
                    <p className="text-sm font-medium text-white mb-1 group-hover:text-[#FB6B3C] transition-colors">{finding.issue}</p>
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

      {/* MODALS OVERLAY */}
      <AnimatePresence>
        {modalContent && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
          >
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeModal} />
            
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0a1414] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/5">
                <h2 className="text-xl font-semibold text-white">
                  {modalContent.type === 'proposal' && "Create New Proposal"}
                  {modalContent.type === 'metric' && `${modalContent.data.label} Details`}
                  {modalContent.type === 'discrepancy' && "Resolve AI Discrepancy"}
                </h2>
                <button onClick={closeModal} className="p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/50 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto">
                {modalContent.type === 'proposal' && (
                  <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); closeModal(); }}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">Project Name</label>
                        <input type="text" className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]" placeholder="e.g. Highway Exp Phase 3" required />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">State/Region</label>
                        <select className="w-full bg-[#0a1414] border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]" required>
                          <option value="">Select Region...</option>
                          <option value="MH">Maharashtra</option>
                          <option value="GJ">Gujarat</option>
                          <option value="DL">Delhi NCR</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">Target Area (Acres)</label>
                        <input type="number" className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]" placeholder="0.00" required />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-mono text-white/50 uppercase">Estimated Budget (Cr)</label>
                        <input type="number" className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]" placeholder="0.00" required />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-mono text-white/50 uppercase">Description</label>
                      <textarea rows={4} className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-[#ABFF02]" placeholder="Brief project justification..." required></textarea>
                    </div>
                    <div className="pt-4 flex justify-end gap-3 border-t border-white/5">
                      <button type="button" onClick={closeModal} className="px-4 py-2 rounded-lg text-sm text-white/70 hover:bg-white/5">Cancel</button>
                      <button type="submit" className="px-6 py-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black text-sm font-medium rounded-lg">Submit Proposal</button>
                    </div>
                  </form>
                )}

                {modalContent.type === 'metric' && modalContent.data?.details && (
                  <div className="space-y-4">
                    <div className="relative mb-6">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                      <input type="text" placeholder={`Search ${modalContent.data.label}...`} className="w-full bg-white/5 border border-white/10 rounded-lg pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-white/30" />
                    </div>
                    <div className="bg-white/5 border border-white/5 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-white/5 border-b border-white/5">
                          <tr>
                            {Object.keys(modalContent.data.details[0]).map((key) => (
                              <th key={key} className="p-3 text-xs font-mono text-white/50 uppercase">{key}</th>
                            ))}
                            <th className="p-3"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {modalContent.data.details.map((row: any, i: number) => (
                            <tr key={i} className="border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
                              {Object.values(row).map((val: any, j: number) => (
                                <td key={j} className="p-3 text-white/80">{val}</td>
                              ))}
                              <td className="p-3 text-right">
                                <button className="text-white/40 hover:text-white"><ArrowRight className="w-4 h-4" /></button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {modalContent.type === 'discrepancy' && modalContent.data && (
                  <div className="space-y-6">
                    <div className="flex items-start gap-4 p-4 bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 rounded-xl">
                      <AlertTriangle className="w-6 h-6 text-[#FB6B3C] shrink-0 mt-1" />
                      <div>
                        <h4 className="text-lg font-medium text-white mb-2">{modalContent.data.issue}</h4>
                        <p className="text-sm text-white/70 leading-relaxed">{modalContent.data.description}</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                        <p className="text-xs font-mono text-white/40 uppercase mb-1">Document Reference</p>
                        <p className="text-sm text-white font-mono">{modalContent.data.docRef}</p>
                        <button className="mt-3 text-xs text-[#5DFBC1] hover:underline">View Uploaded PDF</button>
                      </div>
                      <div className="p-4 bg-white/5 border border-white/10 rounded-xl">
                        <p className="text-xs font-mono text-white/40 uppercase mb-1">WebGIS Reference</p>
                        <p className="text-sm text-white font-mono">{modalContent.data.gisRef}</p>
                        <button className="mt-3 text-xs text-[#5DFBC1] hover:underline">View on Map</button>
                      </div>
                    </div>

                    <div className="pt-4 flex justify-end gap-3 border-t border-white/5 mt-4">
                      <button onClick={closeModal} className="px-4 py-2 rounded-lg text-sm text-white/70 hover:bg-white/5">Ignore</button>
                      <button onClick={closeModal} className="px-6 py-2 bg-[#FB6B3C] hover:bg-[#ff865e] text-white text-sm font-medium rounded-lg flex items-center gap-2">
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
