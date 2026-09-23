"use client";

import React, { useState } from 'react';
import { ArrowLeft, MapPin, Calendar, Users, Map, FileText, BrainCircuit, IndianRupee, Activity, CheckCircle2, AlertTriangle, FileWarning, Search, Download, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ResponsiveContainer, BarChart, CartesianGrid, XAxis, YAxis, Tooltip as RechartsTooltip, Bar } from 'recharts';
import { NumberCounter } from '@/components/animations/NumberCounter';

const tabs = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'parcels', label: 'Parcels', icon: MapPin },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'ai-analysis', label: 'AI Analysis', icon: BrainCircuit },
  { id: 'compensation', label: 'Compensation', icon: IndianRupee },
  { id: 'families', label: 'Families', icon: Users },
];

// Rich Mock Data tailored for Backend Devs
const projectDetails = {
  id: "PRJ-NH48-001",
  name: "NH-48 Highway Expansion",
  status: "ACTIVE",
  district: "Udaipur",
  state: "Rajasthan",
  startDate: "2026-01-15T00:00:00Z",
  estimatedCompletion: "2026-12-30T00:00:00Z",
  description: "Expansion of National Highway 48 passing through Udaipur district to create a 6-lane economic corridor. Requires acquisition of commercial and agricultural parcels along the existing bypass.",
  totalArea: 842.6,
  areaAcquired: 320.5,
  budget: 450000000, // 45 Cr
  budgetSpent: 125000000, // 12.5 Cr
  parcelsCount: 345,
  familiesAffected: 210,
  
  // Tab-specific mock data
  parcels: [
    { id: "P-442", owner: "Ramesh Singh", type: "Agricultural", area: "2.4 acres", status: "Surveyed", aadharVerified: true },
    { id: "P-443", owner: "Priya Desai", type: "Commercial", area: "0.8 acres", status: "Notice 3(A)", aadharVerified: true },
    { id: "P-444", owner: "Unknown (Disputed)", type: "Residential", area: "1.2 acres", status: "On Hold", aadharVerified: false },
    { id: "P-445", owner: "Manoj Kumar", type: "Agricultural", area: "5.1 acres", status: "Acquired", aadharVerified: true },
  ],
  
  documents: [
    { id: "DOC-992", name: "Form-C Consent_P442.pdf", type: "Consent Form", uploadedBy: "Field Agent 3", date: "2026-09-12", aiStatus: "Verified" },
    { id: "DOC-993", name: "Land_Registry_P444.pdf", type: "Registry", uploadedBy: "Legal Dept", date: "2026-09-14", aiStatus: "Flagged" },
    { id: "DOC-994", name: "Valuation_Report_Q3.pdf", type: "Valuation", uploadedBy: "Finance Dept", date: "2026-09-20", aiStatus: "Processing" },
  ],

  aiFindings: [
    { id: "AI-101", severity: "CRITICAL", title: "Area Mismatch on P-444", desc: "Registry doc shows 1.5 acres but GIS polygon area is 1.2 acres.", docId: "DOC-993" },
    { id: "AI-102", severity: "HIGH", title: "Missing Signature on Consent", desc: "Form-C for parcel P-443 is missing the co-owner's signature.", docId: "DOC-992 (Related)" },
    { id: "AI-103", severity: "LOW", title: "Blurry Aadhar Scan", desc: "Identity document for owner of P-445 is below OCR quality threshold.", docId: "DOC-802" },
  ],

  compensation: [
    { id: "TXN-8812", parcelId: "P-445", amount: "₹ 45,00,000", status: "Disbursed", method: "DBT" },
    { id: "TXN-8813", parcelId: "P-442", amount: "₹ 12,50,000", status: "Pending Approval", method: "DBT" },
    { id: "TXN-8814", parcelId: "P-444", amount: "₹ 8,90,000", status: "On Hold (Legal)", method: "Cheque" },
  ]
};

export default function ProjectDetailPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const project = projectDetails;
  const progressPercent = Math.round((project.areaAcquired / project.totalArea) * 100);

  return (
    <div className="space-y-6 pb-12 font-primary">
      {/* Back navigation */}
      <Link href="/projects" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        Back to Projects
      </Link>

      {/* Header Card (Dark Theme) */}
      <div className="bg-black/40 backdrop-blur-md rounded-2xl p-6 md:p-8 border border-white/10 shadow-2xl flex flex-col lg:flex-row lg:items-start justify-between gap-8 relative overflow-hidden">
        {/* Subtle Background Glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#ABFF02]/5 rounded-full blur-[80px] pointer-events-none" />
        
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <h1 className="text-2xl md:text-3xl font-bold text-white">{project.name}</h1>
            <div className="px-3 py-1 bg-[#ABFF02]/20 border border-[#ABFF02]/30 text-[#ABFF02] text-[10px] font-mono uppercase tracking-wider rounded-full flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-[#ABFF02] rounded-full animate-pulse" />
              {project.status}
            </div>
            <span className="text-xs font-mono text-white/30">{project.id}</span>
          </div>
          
          <p className="text-white/60 max-w-3xl mb-6 text-sm leading-relaxed">
            {project.description}
          </p>
          
          <div className="flex flex-wrap gap-4 text-xs font-mono text-white/50">
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 px-3 py-2 rounded-lg">
              <MapPin className="w-4 h-4 text-[#FB6B3C]" />
              {project.district}, {project.state}
            </div>
            <div className="flex items-center gap-2 bg-white/5 border border-white/5 px-3 py-2 rounded-lg">
              <Calendar className="w-4 h-4 text-[#5DFBC1]" />
              Started: {new Date(project.startDate).toLocaleDateString('en-IN')}
            </div>
          </div>
        </div>
        
        <div className="lg:min-w-[280px] shrink-0 relative z-10">
          <div className="bg-white/5 border border-white/10 p-5 rounded-xl">
            <div className="text-xs font-mono text-white/50 mb-2 uppercase tracking-wider">Acquisition Progress</div>
            <div className="flex items-end gap-2 mb-3">
              <span className="text-3xl font-bold text-white"><NumberCounter value={progressPercent} />%</span>
              <span className="text-xs mb-1.5 text-white/40">({project.areaAcquired} / {project.totalArea} acres)</span>
            </div>
            <div className="w-full bg-black/50 rounded-full h-1.5 overflow-hidden border border-white/5">
              <div 
                className="bg-[#ABFF02] h-full rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(171,255,2,0.5)]" 
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Modern Tabs */}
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
                  ? 'border-[#ABFF02] text-[#ABFF02] bg-[#ABFF02]/5' 
                  : 'border-transparent text-white/50 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Area */}
      <div className="min-h-[400px] mt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: "Total Budget", value: `₹${(project.budget/10000000).toFixed(1)} Cr`, desc: "Approved" },
                    { label: "Budget Utilized", value: `₹${(project.budgetSpent/10000000).toFixed(1)} Cr`, desc: `${Math.round((project.budgetSpent/project.budget)*100)}% Spent` },
                    { label: "Total Parcels", value: project.parcelsCount, desc: "Identified in GIS" },
                    { label: "Families Affected", value: project.familiesAffected, desc: "Pending R&R" },
                  ].map((stat, i) => (
                    <div key={i} className="bg-black/40 backdrop-blur-md p-5 rounded-xl border border-white/10 hover:border-white/20 transition-colors">
                      <div className="text-xs font-mono text-white/50 mb-1 uppercase">{stat.label}</div>
                      <div className="text-2xl font-semibold text-white mb-1">{stat.value}</div>
                      <div className="text-xs text-[#5DFBC1]">{stat.desc}</div>
                    </div>
                  ))}
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* WebGIS Map Placeholder */}
                  <div className="lg:col-span-2 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-1 flex flex-col relative overflow-hidden min-h-[400px]">
                    <div className="absolute top-4 left-4 z-10 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-[#ABFF02] animate-pulse" />
                      <span className="text-xs font-mono text-white/80">Live GIS Sync</span>
                    </div>
                    {/* Placeholder image simulating a dark-mode map */}
                    <div className="w-full h-full bg-[#031010] rounded-lg relative overflow-hidden flex items-center justify-center">
                       <div 
                        className="absolute inset-0 opacity-40 bg-cover bg-center"
                        style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1524661135-423995f22d0b?q=80&w=1200")' }}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#052424] to-transparent" />
                      <Map className="w-16 h-16 text-white/20 relative z-10" />
                    </div>
                  </div>

                  {/* Activity Timeline */}
                  <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-6">
                    <h3 className="font-semibold text-white mb-6 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#FB6B3C]" /> Recent Updates
                    </h3>
                    <div className="space-y-6 relative before:absolute before:inset-0 before:ml-2 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-white/10 before:to-transparent">
                      {[
                        { title: "Compensation Disbursed (P-445)", time: "2 hours ago" },
                        { title: "Notice 3(A) published in Gazette", time: "1 day ago" },
                        { title: "AI completed Doc analysis batch #4", time: "3 days ago" },
                      ].map((item, i) => (
                        <div key={i} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                          <div className="flex items-center justify-center w-4 h-4 rounded-full border border-[#ABFF02] bg-black text-slate-500 shadow shrink-0 z-10">
                            <div className="w-1.5 h-1.5 bg-[#ABFF02] rounded-full" />
                          </div>
                          <div className="w-[calc(100%-2rem)] md:w-[calc(50%-1.5rem)] p-3 rounded-lg border border-white/5 bg-white/5">
                            <p className="font-medium text-white text-sm mb-1">{item.title}</p>
                            <p className="text-xs text-white/40 font-mono">{item.time}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PARCELS TAB */}
            {activeTab === 'parcels' && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 overflow-hidden">
                <div className="p-4 border-b border-white/5 flex items-center justify-between">
                  <h3 className="text-white font-medium">Land Parcels Database</h3>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input type="text" placeholder="Search parcels..." className="bg-white/5 border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-sm text-white focus:border-[#ABFF02] outline-none" />
                  </div>
                </div>
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-white/5 border-b border-white/10">
                    <tr>
                      <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Parcel ID</th>
                      <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Owner</th>
                      <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Type & Area</th>
                      <th className="px-6 py-4 font-mono text-xs text-white/50 uppercase">Status</th>
                      <th className="px-6 py-4"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {project.parcels.map((parcel, i) => (
                      <tr key={i} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                        <td className="px-6 py-4 text-white font-mono">{parcel.id}</td>
                        <td className="px-6 py-4">
                          <div className="text-white">{parcel.owner}</div>
                          {parcel.aadharVerified && <div className="text-[10px] text-[#5DFBC1] flex items-center gap-1 mt-0.5"><CheckCircle2 className="w-3 h-3" /> KYC Verified</div>}
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-white">{parcel.area}</div>
                          <div className="text-white/40 text-xs">{parcel.type}</div>
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2.5 py-1 rounded text-xs border border-white/10 bg-white/5 text-white/80">{parcel.status}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button className="text-[#ABFF02] text-xs hover:underline flex items-center gap-1 ml-auto"><ExternalLink className="w-3 h-3"/> View GIS</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* AI ANALYSIS TAB */}
            {activeTab === 'ai-analysis' && (
              <div className="space-y-4">
                <div className="bg-[#FB6B3C]/10 border border-[#FB6B3C]/20 rounded-xl p-5 flex items-start gap-4">
                  <BrainCircuit className="w-6 h-6 text-[#FB6B3C] mt-1 shrink-0" />
                  <div>
                    <h3 className="text-[#FB6B3C] font-semibold mb-1">Agentic AI Scanner Active</h3>
                    <p className="text-sm text-white/70">The NLAMS AI agent continuously cross-references uploaded legal documents with GIS topological data to flag discrepancies.</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 gap-4">
                  {project.aiFindings.map((finding, i) => (
                    <div key={i} className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-5 flex flex-col md:flex-row gap-4 justify-between items-start">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border ${finding.severity === 'CRITICAL' ? 'bg-red-500/20 text-red-400 border-red-500/30' : finding.severity === 'HIGH' ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' : 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'}`}>
                            {finding.severity}
                          </span>
                          <h4 className="text-white font-medium">{finding.title}</h4>
                        </div>
                        <p className="text-sm text-white/60 mb-3">{finding.desc}</p>
                        <div className="text-xs font-mono text-white/40">Ref: {finding.docId}</div>
                      </div>
                      <button className="shrink-0 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm text-white transition-colors">
                        Review Issue
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DOCUMENTS TAB */}
            {activeTab === 'documents' && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {project.documents.map((doc, i) => (
                    <div key={i} className="bg-white/5 border border-white/10 rounded-xl p-4 flex flex-col">
                      <div className="flex items-start justify-between mb-4">
                        <div className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center text-[#5DFBC1]">
                          <FileText className="w-5 h-5" />
                        </div>
                        <span className={`text-[10px] font-mono px-2 py-1 rounded border ${doc.aiStatus === 'Verified' ? 'bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]' : doc.aiStatus === 'Flagged' ? 'bg-[#FB6B3C]/10 border-[#FB6B3C]/30 text-[#FB6B3C]' : 'bg-white/5 border-white/10 text-white/50'}`}>
                          AI: {doc.aiStatus}
                        </span>
                      </div>
                      <h4 className="text-sm text-white font-medium mb-1 truncate">{doc.name}</h4>
                      <p className="text-xs font-mono text-white/40 mb-4">{doc.type}</p>
                      
                      <div className="mt-auto pt-4 border-t border-white/5 flex items-center justify-between">
                        <div className="text-[10px] text-white/40">
                          {doc.date} • {doc.uploadedBy}
                        </div>
                        <button className="text-white/40 hover:text-white transition-colors"><Download className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* OTHER TABS */}
            {(activeTab === 'compensation' || activeTab === 'families') && (
              <div className="bg-black/40 backdrop-blur-md rounded-xl border border-white/10 p-12 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-full flex items-center justify-center text-white/20 mb-4">
                  {(() => {
                    const ActiveIcon = tabs.find(t => t.id === activeTab)?.icon;
                    return ActiveIcon ? <ActiveIcon className="w-8 h-8" /> : null;
                  })()}
                </div>
                <h3 className="text-lg font-medium text-white mb-2">{tabs.find(t => t.id === activeTab)?.label} Module</h3>
                <p className="text-white/40 max-w-sm text-sm">Backend schema definition required. Mock data for this workflow is ready to be mapped.</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

    </div>
  );
}
