"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  User,
  Search,
  Shield,
  ArrowRight,
  Server,
  Download,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Lock,
  FileJson,
} from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface AuditLogDto {
  id: string;
  slugId: string | null;
  action: string;
  module: string;
  severity: "info" | "warning" | "critical";
  entity: string;
  entityId: string;
  userId: string | null;
  userName: string;
  userRole: string;
  details: string;
  metadata: Record<string, unknown>;
  ipAddress: string;
  prevHash: string | null;
  recordHash: string;
  timestamp: string;
}

interface ChainVerificationResult {
  valid: boolean;
  totalRecords: number;
  verifiedRecords: number;
  headHash: string | null;
  firstBrokenId: string | null;
  issues: Array<{ id: string; reason: string }>;
  checkedAt: string;
}

const MODULES = [
  { value: "", label: "All Modules" },
  { value: "auth", label: "Authentication" },
  { value: "projects", label: "Projects" },
  { value: "proposals", label: "Proposals" },
  { value: "gis", label: "GIS / Parcels" },
  { value: "compensation", label: "Compensation" },
  { value: "families", label: "Affected Families" },
  { value: "rr", label: "R&R Workflow" },
  { value: "possession", label: "Possession" },
  { value: "documents", label: "Documents" },
  { value: "ai", label: "Agentic AI" },
  { value: "system", label: "System" },
];

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [summary, setSummary] = useState({ totalCount: 0, criticalCount: 0, warningCount: 0, infoCount: 0 });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<ChainVerificationResult | null>(null);
  const [expandedHashId, setExpandedHashId] = useState<string | null>(null);

  const buildFilterQuery = useCallback(() => {
    const qs = new URLSearchParams();
    if (searchTerm.trim()) qs.set("search", searchTerm.trim());
    if (severityFilter) qs.set("severity", severityFilter);
    if (moduleFilter) qs.set("module", moduleFilter);
    if (fromDate) qs.set("from", new Date(`${fromDate}T00:00:00.000Z`).toISOString());
    if (toDate) qs.set("to", new Date(`${toDate}T23:59:59.999Z`).toISOString());
    return qs;
  }, [searchTerm, severityFilter, moduleFilter, fromDate, toDate]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildFilterQuery();
      const res = await apiFetch<{
        logs: AuditLogDto[];
        total: number;
        summary: { totalCount: number; criticalCount: number; warningCount: number; infoCount: number };
      }>(`/api/audit?${qs.toString()}`);
      setLogs(res.logs);
      setSummary(res.summary);
    } catch (err) {
      console.error("Failed loading audit logs:", err);
    } finally {
      setLoading(false);
    }
  }, [buildFilterQuery]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadLogs();
    }, 180);
    return () => clearTimeout(t);
  }, [loadLogs]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await apiFetch<ChainVerificationResult>("/api/audit/verify");
      setVerification(res);
    } catch (err) {
      console.error("Chain verification failed:", err);
    } finally {
      setVerifying(false);
    }
  };

  const handleExport = (format: "csv" | "json") => {
    const qs = buildFilterQuery();
    qs.set("format", format);
    window.open(`/api/audit/export?${qs.toString()}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6 text-white pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-full mb-3">
            <Shield className="w-4 h-4 text-[#ABFF02]" />
            <span className="text-xs font-mono text-white/70 uppercase tracking-wider">
              SHA-256 Hash-Chained Audit Ledger
            </span>
          </div>
          <h1 className="text-3xl font-semibold text-white tracking-tight font-secondary">
            Immutable Activity Log
          </h1>
          <p className="text-white/50 mt-1 text-sm max-w-2xl">
            Append-only cryptographic record of portal sign-ins, RBAC approvals, disbursements, GIS mutations, and AI verifications.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={verifying}
            onClick={() => void handleVerifyChain()}
            className="flex items-center gap-2 bg-[#ABFF02]/15 hover:bg-[#ABFF02]/25 text-[#ABFF02] border border-[#ABFF02]/35 px-4 py-2.5 rounded-lg transition-colors font-medium text-sm font-secondary"
          >
            {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            Verify Chain Integrity
          </button>
          <button
            type="button"
            onClick={() => handleExport("csv")}
            className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white border border-white/10 px-4 py-2.5 rounded-lg transition-colors font-medium text-sm font-secondary"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport("json")}
            className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white/80 border border-white/10 px-3.5 py-2.5 rounded-lg transition-colors font-medium text-sm font-secondary"
          >
            <FileJson className="w-4 h-4" />
            JSON
          </button>
        </div>
      </div>

      {/* Integrity Banner */}
      {verification && (
        <div
          className={cn(
            "p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3",
            verification.valid
              ? "bg-[#ABFF02]/10 border-[#ABFF02]/30 text-[#ABFF02]"
              : "bg-[#FB6B3C]/10 border-[#FB6B3C]/30 text-[#FB6B3C]"
          )}
        >
          <div className="flex items-start gap-3">
            {verification.valid ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <div className="text-xs font-mono space-y-1">
              <div className="font-semibold text-sm font-secondary">
                {verification.valid
                  ? `Cryptographic Ledger Verified: ${verification.verifiedRecords} / ${verification.totalRecords} records valid`
                  : `Integrity Warning: ${verification.issues.length} broken or mismatched record(s) found (${verification.firstBrokenId})`}
              </div>
              {verification.headHash && (
                <div className="text-white/70 truncate max-w-2xl">
                  HEAD SHA-256: {verification.headHash}
                </div>
              )}
            </div>
          </div>
          <span className="text-[11px] font-mono text-white/50">
            Checked {new Date(verification.checkedAt).toLocaleTimeString("en-IN")}
          </span>
        </div>
      )}

      {/* Summary Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Matched Entries", val: summary.totalCount, accent: "text-white" },
          { label: "Info Events", val: summary.infoCount, accent: "text-[#5DFBC1]" },
          { label: "Warnings", val: summary.warningCount, accent: "text-[#FB6B3C]" },
          { label: "Critical Alerts", val: summary.criticalCount, accent: "text-red-400" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-black/40 border border-white/10 rounded-xl px-4 py-3 flex items-center justify-between"
          >
            <span className="text-xs font-mono text-white/50 uppercase">{kpi.label}</span>
            <span className={cn("text-lg font-mono font-bold", kpi.accent)}>{kpi.val}</span>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-lg">
        <div className="relative md:col-span-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search action, user, entity, details..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:ring-1 focus:ring-[#ABFF02]/50 focus:border-[#ABFF02]/50 outline-none transition-all font-secondary"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="md:col-span-2 bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer font-secondary"
        >
          <option value="" className="bg-[#052424]">All Severities</option>
          <option value="info" className="bg-[#052424]">Info</option>
          <option value="warning" className="bg-[#052424]">Warning</option>
          <option value="critical" className="bg-[#052424]">Critical</option>
        </select>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="md:col-span-2 bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer font-secondary"
        >
          {MODULES.map((m) => (
            <option key={m.value || "all"} value={m.value} className="bg-[#052424]">
              {m.label}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          title="From Date"
          className="md:col-span-2 bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-xs text-white/80 font-mono focus:ring-1 focus:ring-[#ABFF02]/50 outline-none"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          title="To Date"
          className="md:col-span-2 bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-xs text-white/80 font-mono focus:ring-1 focus:ring-[#ABFF02]/50 outline-none"
        />
      </div>

      {/* Audit Timeline List */}
      <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden p-6">
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-white/50 font-mono text-xs">
            <Loader2 className="w-4 h-4 animate-spin text-[#ABFF02]" /> Querying immutable ledger...
          </div>
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-white/40 font-secondary">
            No audit logs match the selected filters.
          </div>
        ) : (
          <div className="space-y-5 relative before:absolute before:inset-y-0 before:left-2 before:w-[1px] before:bg-white/10">
            {logs.map((log) => {
              const isExpanded = expandedHashId === log.id;
              return (
                <div key={log.id} className="relative flex gap-5 z-10 group">
                  <div className="flex flex-col items-center mt-2">
                    <div
                      className={cn(
                        "w-4 h-4 rounded-full bg-[#052424] border-[3px] shrink-0",
                        log.severity === "critical"
                          ? "border-red-400"
                          : log.severity === "warning"
                            ? "border-[#FB6B3C]"
                            : "border-[#ABFF02]"
                      )}
                    />
                  </div>

                  <div className="flex-1 bg-white/5 border border-white/5 hover:border-white/20 rounded-xl p-4 transition-colors">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-white font-medium font-secondary tracking-wide">
                          {log.action}
                        </span>
                        <span className="text-white/40 text-xs flex items-center gap-1 font-mono">
                          <ArrowRight className="w-3 h-3" /> {log.entity} ({log.entityId})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-white/50">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-white/30" />
                          {new Date(log.timestamp).toLocaleString("en-IN")}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-white/70 uppercase">
                          {log.module}
                        </span>
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded border uppercase",
                            log.severity === "critical"
                              ? "bg-red-500/15 text-red-300 border-red-500/30"
                              : log.severity === "warning"
                                ? "bg-[#FB6B3C]/15 text-[#FB6B3C] border-[#FB6B3C]/30"
                                : "bg-[#ABFF02]/10 text-[#ABFF02] border-[#ABFF02]/25"
                          )}
                        >
                          {log.severity}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/70 font-secondary">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-md border border-white/5">
                          <User className="w-3.5 h-3.5 text-[#ABFF02]" />
                          {log.userName} ({log.userRole.replace(/_/g, " ")})
                        </span>
                        <span className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-md border border-white/5 font-mono">
                          <Server className="w-3.5 h-3.5 text-[#5DFBC1]" />
                          {log.ipAddress}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedHashId(isExpanded ? null : log.id)}
                        className="text-[11px] font-mono text-[#5DFBC1] hover:underline"
                      >
                        {isExpanded ? "Hide Hash Proof" : `SHA-256: ${log.recordHash.slice(0, 12)}...`}
                      </button>
                    </div>

                    {log.details && (
                      <div className="mt-3 p-3 bg-black/50 border border-white/5 rounded-lg text-xs font-mono text-white/60 whitespace-pre-wrap">
                        {log.details}
                      </div>
                    )}

                    {isExpanded && (
                      <div className="mt-3 p-3 bg-black/70 border border-[#5DFBC1]/20 rounded-lg text-[11px] font-mono text-white/60 space-y-1 break-all">
                        <div>
                          <span className="text-white/40">RECORD HASH: </span>
                          <span className="text-[#ABFF02]">{log.recordHash}</span>
                        </div>
                        <div>
                          <span className="text-white/40">PREV HASH: </span>
                          <span>{log.prevHash || "GENESIS"}</span>
                        </div>
                        {Object.keys(log.metadata || {}).length > 0 && (
                          <div>
                            <span className="text-white/40">METADATA: </span>
                            <span>{JSON.stringify(log.metadata)}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
