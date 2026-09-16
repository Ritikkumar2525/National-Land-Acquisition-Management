// @ts-nocheck
// @ts-nocheck
'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, MapPin, Calendar, Users, Map, FileText, BrainCircuit, IndianRupee } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatNumber, formatCurrency } from '@/lib/utils';
import { mockProjects } from '@/lib/mock-data';

const tabs = [
  { id: 'overview', label: 'Overview', icon: Map },
  { id: 'parcels', label: 'Parcels', icon: MapPin },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'ai-analysis', label: 'AI Analysis', icon: BrainCircuit },
  { id: 'compensation', label: 'Compensation', icon: IndianRupee },
  { id: 'families', label: 'Families', icon: Users },
];

export default function ProjectDetailPage() {
  const params = useParams();
  const [activeTab, setActiveTab] = useState('overview');
  
  // For demo, just find the project or default to the first one
  const project = mockProjects.find(p => p.id === params.projectId) || mockProjects[0];

  const progressPercent = Math.round((project.areaAcquired / project.totalArea) * 100);

  return (
    <div className="space-y-6">
      {/* Back navigation */}
      <Link href="/projects" className="inline-flex items-center gap-2 text-sm text-text/60 hover:text-primary transition-colors group">
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        Back to Projects
      </Link>

      {/* Header */}
      <div className="bg-surface rounded-xl p-6 border border-text/10 shadow-sm flex flex-col md:flex-row md:items-start justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <p className="text-text/70 max-w-3xl mb-4 text-sm leading-relaxed">
            {project.description}
          </p>
          <div className="flex flex-wrap gap-4 text-sm text-text/60">
            <div className="flex items-center gap-1.5 bg-surface-alt px-3 py-1.5 rounded-md">
              <MapPin className="w-4 h-4" />
              {project.district}, {project.state}
            </div>
            <div className="flex items-center gap-1.5 bg-surface-alt px-3 py-1.5 rounded-md">
              <Calendar className="w-4 h-4" />
              Started: {new Date(project.startDate).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </div>
          </div>
        </div>
        
        <div className="md:min-w-[200px] shrink-0">
          <div className="bg-surface-alt p-4 rounded-lg">
            <div className="text-sm text-text/60 mb-1">Acquisition Progress</div>
            <div className="flex items-end gap-2 mb-2">
              <span className="text-2xl font-bold">{progressPercent}%</span>
              <span className="text-sm mb-1 text-text/50">({formatNumber(project.areaAcquired)} / {formatNumber(project.totalArea)} acres)</span>
            </div>
            <div className="w-full bg-surface rounded-full h-2 overflow-hidden border border-text/5">
              <div 
                className="bg-primary h-full rounded-full transition-all duration-1000 ease-out" 
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto hide-scrollbar gap-2 border-b border-text/10">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id 
                ? 'border-primary text-primary' 
                : 'border-transparent text-text/60 hover:text-text hover:border-text/20'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-surface p-5 rounded-xl border border-text/10">
                    <div className="text-sm text-text/60 mb-1">Total Budget</div>
                    <div className="text-xl font-semibold">{formatCurrency(project.budget)}</div>
                  </div>
                  <div className="bg-surface p-5 rounded-xl border border-text/10">
                    <div className="text-sm text-text/60 mb-1">Parcels</div>
                    <div className="text-xl font-semibold">{project.parcelsCount} <span className="text-sm text-text/40 font-normal">Plots</span></div>
                  </div>
                  <div className="bg-surface p-5 rounded-xl border border-text/10">
                    <div className="text-sm text-text/60 mb-1">Families Affected</div>
                    <div className="text-xl font-semibold">{project.familiesAffected}</div>
                  </div>
                  <div className="bg-surface p-5 rounded-xl border border-text/10">
                    <div className="text-sm text-text/60 mb-1">Expected Completion</div>
                    <div className="text-xl font-semibold">Dec 2025</div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-surface rounded-xl border border-text/10 p-6 min-h-[300px] flex items-center justify-center">
                    <p className="text-text/40 flex flex-col items-center gap-2">
                      <Map className="w-8 h-8 opacity-50" />
                      Map visualization placeholder
                    </p>
                  </div>
                  <div className="bg-surface rounded-xl border border-text/10 p-6 min-h-[300px]">
                    <h3 className="font-semibold mb-4">Recent Activity</h3>
                    <div className="space-y-4">
                      {/* Mock activity feed */}
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex gap-3 text-sm pb-4 border-b border-text/5 last:border-0 last:pb-0">
                          <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                          <div>
                            <p className="font-medium">Notice 3(A) published</p>
                            <p className="text-text/50 mt-0.5">2 days ago • Official Gazette</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab !== 'overview' && (
              <div className="bg-surface rounded-xl border border-text/10 p-12 flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 bg-surface-alt rounded-full flex items-center justify-center text-text/20 mb-4">
                  {tabs.find(t => t.id === activeTab)?.icon({ className: 'w-8 h-8' })}
                </div>
                <h3 className="text-lg font-medium mb-2">{tabs.find(t => t.id === activeTab)?.label} Module</h3>
                <p className="text-text/50 max-w-sm">This module is under development. It will contain detailed information and management tools for this specific aspect.</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

    </div>
  );
}
