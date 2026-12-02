"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  Upload,
  Search,
  Eye,
  Download,
  Brain,
  X,
  AlertTriangle,
  CheckCircle2,
  Activity,
  FileCheck,
  Loader2,
  History,
  Archive,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";

interface DocumentListItem {
  id: string;
  code: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  parcelId: string | null;
  parcelCode: string | null;
  name: string;
  type: string;
  category: string;
  mimeType: string;
  size: number;
  checksumSha256: string;
  status: string;
  aiStatus: string;
  aiProcessed: boolean;
  versionsCount: number;
  uploadedByName: string;
  uploadedAt: string;
  latestRunId: string | null;
  latestRunConfidence: number | null;
  openFindingsCount: number;
}

interface DocumentDetail extends DocumentListItem {
  versions: Array<{
    id: string;
    version: number;
    size: number;
    checksumSha256: string;
    changes: string;
    uploadedBy: string;
    uploadedAt: string;
  }>;
  aiRuns: Array<{
    id: string;
    code: string;
    status: string;
    currentStep: string;
    progress: number;
    classification: string | null;
    confidence: number;
    extractedFields: Record<string, unknown>;
    startedAt: string;
    completedAt: string | null;
  }>;
  findings: Array<{
    id: string;
    runId: string;
    type: string;
    severity: string;
    title: string;
    description: string;
    systemValue: string | null;
    documentValue: string | null;
    confidence: number;
    status: string;
  }>;
}

const FIXED_DOCUMENT_TYPE = "land_acquisition_proposal";
const FIXED_DOCUMENT_CATEGORY = "legal";

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentListItem[]>([]);
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [parcels, setParcels] = useState<Array<{ id: string; code: string; projectId: string; ownerName: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [aiStatusFilter, setAiStatusFilter] = useState("all");

  // Viewer Modal State
  const [selectedDocument, setSelectedDocument] = useState<DocumentDetail | null>(null);
  const [activeVersion, setActiveVersion] = useState<number>(1);
  const [detailLoading, setDetailLoading] = useState(false);

  // Upload New Document Modal State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploadProjectId, setUploadProjectId] = useState("");
  const [uploadParcelId, setUploadParcelId] = useState("");
  const [autoRunAi, setAutoRunAi] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [queuedBanner, setQueuedBanner] = useState<{
    runId: string;
    runCode: string;
    projectId: string;
    documentName: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Version Upload Modal/Inline State
  const [showVersionForm, setShowVersionForm] = useState(false);
  const [versionFile, setVersionFile] = useState<File | null>(null);
  const [versionSummary, setVersionSummary] = useState("");
  const [versionUploading, setVersionUploading] = useState(false);
  const [aiTriggering, setAiTriggering] = useState(false);

  const loadDocuments = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      if (categoryFilter !== "all") qs.set("category", categoryFilter);
      if (aiStatusFilter !== "all") qs.set("aiStatus", aiStatusFilter);

      const res = await apiFetch<{
        documents: DocumentListItem[];
        projects: Array<{ id: string; code: string; name: string }>;
        parcels: Array<{ id: string; code: string; projectId: string; ownerName: string }>;
      }>(`/api/documents?${qs.toString()}`);

      setDocuments(res.documents);
      setProjects(res.projects);
      setParcels(res.parcels);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, [searchTerm, categoryFilter, aiStatusFilter]);

  useEffect(() => {
    const t = setTimeout(() => void loadDocuments(), 150);
    return () => clearTimeout(t);
  }, [loadDocuments]);

  const openViewer = async (docId: string) => {
    setDetailLoading(true);
    setShowVersionForm(false);
    setInfoMsg(null);
    try {
      const res = await apiFetch<{ document: DocumentDetail }>(`/api/documents/${docId}`);
      setSelectedDocument(res.document);
      setActiveVersion(res.document.versionsCount || 1);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load document details");
    } finally {
      setDetailLoading(false);
    }
  };

  const openUploadModal = () => {
    setUploadFile(null);
    setUploadName("");
    setUploadProjectId(projects[0]?.id || "");
    setUploadParcelId("");
    setAutoRunAi(true);
    setErrorMsg(null);
    setIsUploadOpen(true);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setErrorMsg("Please choose a file before uploading.");
      return;
    }
    setUploading(true);
    setErrorMsg(null);
    setQueuedBanner(null);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("projectId", uploadProjectId);
      if (uploadParcelId) fd.append("parcelId", uploadParcelId);
      fd.append("type", FIXED_DOCUMENT_TYPE);
      fd.append("category", FIXED_DOCUMENT_CATEGORY);
      fd.append("autoRunAi", autoRunAi ? "true" : "false");
      if (uploadName.trim()) fd.append("name", uploadName.trim());

      const res = await apiFetch<{
        document: { id: string; name?: string; projectId?: string };
        aiRun?: { id: string; code: string; status: string; error?: string } | null;
      }>("/api/documents", {
        method: "POST",
        body: fd,
      });
      setIsUploadOpen(false);
      await loadDocuments();
      if (res.document?.id) {
        await openViewer(res.document.id);
      }
      if (res.aiRun?.status === "queued") {
        setQueuedBanner({
          runId: res.aiRun.id,
          runCode: res.aiRun.code,
          projectId: res.document?.projectId || uploadProjectId,
          documentName: res.document?.name || uploadFile.name,
        });
        setInfoMsg(
          `Auto-queued Spatial AI pipeline (${res.aiRun.code}). Any polygon corner coordinates will sync acquired plots and landowners directly to WebGIS Tracking.`
        );
      } else if (res.aiRun?.status === "unavailable") {
        setInfoMsg(
          `Uploaded document cleanly, but Python AI service was unavailable for auto-run (${res.aiRun.error || "connection refused"}). You can re-trigger manually.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload document");
    } finally {
      setUploading(false);
    }
  };

  const handleVersionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocument || !versionFile) return;
    setVersionUploading(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", versionFile);
      fd.append("changesSummary", versionSummary.trim() || "Updated document revision");
      await apiFetch(`/api/documents/${selectedDocument.id}/versions`, {
        method: "POST",
        body: fd,
      });
      setShowVersionForm(false);
      setVersionFile(null);
      setVersionSummary("");
      await loadDocuments();
      await openViewer(selectedDocument.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload new version");
    } finally {
      setVersionUploading(false);
    }
  };

  const handleArchiveDocument = async (doc: DocumentListItem) => {
    try {
      await apiFetch(`/api/documents/${doc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "archived" }),
      });
      if (selectedDocument?.id === doc.id) {
        setSelectedDocument(null);
      }
      await loadDocuments();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to archive document");
    }
  };

  const handleTriggerAiAudit = async () => {
    if (!selectedDocument) return;
    setAiTriggering(true);
    setInfoMsg(null);
    try {
      const res = await apiFetch<{ runId: string; code: string }>("/api/ai/runs", {
        method: "POST",
        body: JSON.stringify({ documentId: selectedDocument.id }),
      });
      setInfoMsg(`AI audit run ${res.code} queued via LangGraph agent.`);
      await openViewer(selectedDocument.id);
      await loadDocuments();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        setInfoMsg(
          "AI execution bridge activates in Feature 6 (Python FastAPI + LangGraph + Groq service). Existing AI findings remain visible in AI Review."
        );
      } else {
        setInfoMsg(err instanceof Error ? err.message : "AI service not started yet.");
      }
    } finally {
      setAiTriggering(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  };

  const renderAiBadge = (aiStatus: string) => {
    if (aiStatus === "verified") {
      return (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5DFBC1]/10 border border-[#5DFBC1]/30 text-[#5DFBC1] text-[10px] font-mono uppercase tracking-wider">
          <CheckCircle2 className="w-3 h-3" /> Verified
        </div>
      );
    }
    if (aiStatus === "flagged") {
      return (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FB6B3C]/10 border border-[#FB6B3C]/30 text-[#FB6B3C] text-[10px] font-mono uppercase tracking-wider">
          <AlertTriangle className="w-3 h-3" /> Flagged
        </div>
      );
    }
    if (aiStatus === "processing" || aiStatus === "queued") {
      return (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-[10px] font-mono uppercase tracking-wider">
          <Activity className="w-3 h-3" /> {aiStatus}
        </div>
      );
    }
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/15 text-white/60 text-[10px] font-mono uppercase tracking-wider">
        <Brain className="w-3 h-3" /> {aiStatus}
      </div>
    );
  };

  const previewUrl = selectedDocument
    ? `/api/documents/${selectedDocument.id}/download?disposition=inline&version=${activeVersion}`
    : "";

  return (
    <div className="space-y-8 text-white pb-12 h-[calc(100vh-80px)] overflow-y-auto custom-scrollbar pr-2">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/5 border border-white/10 rounded-full mb-4">
            <FileText className="w-4 h-4 text-white/70" />
            <span className="text-xs font-mono text-white/70 uppercase tracking-wider">
              Document Vault
            </span>
          </div>
          <h1 className="text-3xl font-semibold text-white tracking-tight font-secondary">Verified Records</h1>
          <p className="text-white/50 mt-1 text-sm">
            Secure storage, versioning, and agentic processing for all land acquisition documents.
          </p>
        </div>
        <button
          onClick={openUploadModal}
          className="flex items-center gap-2 bg-[#ABFF02] hover:bg-[#bbf041] text-black px-5 py-2.5 rounded-lg transition-colors font-medium text-sm shadow-[0_0_15px_rgba(171,255,2,0.1)]"
        >
          <Upload className="w-4 h-4" />
          Upload Document
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200 text-xs flex justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="underline ml-4">Dismiss</button>
        </div>
      )}

      {queuedBanner && (
        <div className="p-3.5 rounded-xl bg-[#ABFF02]/10 border border-[#ABFF02]/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[#ABFF02] font-medium">
              Spatial AI Audit Auto-Triggered ({queuedBanner.runCode})
            </p>
            <p className="text-white/70">
              {queuedBanner.documentName} is running through extraction, Shapely polygon intersection, and automatic WebGIS / Family sync.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/ai-review?runId=${queuedBanner.runId}`}
              className="px-3 py-1.5 rounded-lg bg-[#ABFF02] text-black font-medium hover:bg-[#bbf041] transition-colors"
            >
              Inspect AI Run
            </Link>
            <Link
              href={`/map?projectId=${queuedBanner.projectId}`}
              className="px-3 py-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 border border-white/15 transition-colors"
            >
              View on WebGIS
            </Link>
            <button
              onClick={() => setQueuedBanner(null)}
              className="px-2 py-1.5 text-white/50 hover:text-white"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-4 bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-xl shadow-lg">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
          <input
            type="text"
            placeholder="Search documents by name, code, project, or parcel..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:ring-1 focus:ring-[#ABFF02]/50 focus:border-[#ABFF02]/50 outline-none transition-all font-secondary"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer font-secondary"
          >
            <option value="all" className="bg-[#052424]">All Categories</option>
            <option value="legal" className="bg-[#052424]">Legal</option>
            <option value="technical" className="bg-[#052424]">Technical</option>
            <option value="financial" className="bg-[#052424]">Financial</option>
            <option value="administrative" className="bg-[#052424]">Administrative</option>
          </select>
          <select
            value={aiStatusFilter}
            onChange={(e) => setAiStatusFilter(e.target.value)}
            className="bg-white/5 border border-white/10 py-2 px-3 rounded-lg text-sm text-white focus:ring-1 focus:ring-[#ABFF02]/50 outline-none cursor-pointer font-secondary"
          >
            <option value="all" className="bg-[#052424]">All AI Statuses</option>
            <option value="verified" className="bg-[#052424]">Verified</option>
            <option value="flagged" className="bg-[#052424]">Flagged</option>
            <option value="pending" className="bg-[#052424]">Pending</option>
          </select>
        </div>
      </div>

      {/* Document List */}
      <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-white/5 text-[10px] font-mono uppercase tracking-wider text-white/40">
                <th className="p-4 font-medium">Document Name</th>
                <th className="p-4 font-medium hidden md:table-cell">Project</th>
                <th className="p-4 font-medium hidden sm:table-cell">Type & Size</th>
                <th className="p-4 font-medium">AI Status</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-white/50 text-sm font-secondary">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                    Loading document vault...
                  </td>
                </tr>
              )}
              {!loading &&
                documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-white/5 transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-[#ABFF02]">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <p
                            onClick={() => void openViewer(doc.id)}
                            className="text-sm font-medium text-white font-secondary group-hover:text-[#ABFF02] transition-colors cursor-pointer"
                          >
                            {doc.name}
                          </p>
                          <p className="text-xs text-white/40 mt-0.5 font-mono">
                            {doc.code} • v{doc.versionsCount}
                            {doc.parcelCode ? ` • ${doc.parcelCode}` : ""}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 hidden md:table-cell text-sm text-white/60 font-secondary">
                      {doc.projectName}
                    </td>
                    <td className="p-4 hidden sm:table-cell">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-1 bg-white/5 border border-white/10 rounded text-[10px] font-mono text-white/60 uppercase">
                          {doc.category}
                        </span>
                        <span className="text-xs text-white/40">{formatBytes(doc.size)}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        {renderAiBadge(doc.aiStatus)}
                        {doc.openFindingsCount > 0 && (
                          <span className="text-[10px] font-mono text-[#FB6B3C]">
                            ({doc.openFindingsCount} open)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          title="Inspect & Preview"
                          onClick={() => void openViewer(doc.id)}
                          className="p-2 hover:bg-white/10 text-white/60 hover:text-white rounded-lg transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <a
                          title="Download File"
                          href={`/api/documents/${doc.id}/download`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 hover:bg-white/10 text-white/60 hover:text-[#ABFF02] rounded-lg transition-colors"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                        <button
                          title="Archive Document"
                          onClick={() => void handleArchiveDocument(doc)}
                          className="p-2 hover:bg-white/10 text-white/40 hover:text-red-300 rounded-lg transition-colors"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

              {!loading && documents.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-white/40 font-secondary">
                    No documents found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Modal */}
      <AnimatePresence>
        {isUploadOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#052424]/80 backdrop-blur-sm"
              onClick={() => setIsUploadOpen(false)}
            />
            <motion.form
              onSubmit={handleUploadSubmit}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg bg-[#0a1414] border border-white/10 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            >
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                className="absolute top-4 right-4 p-2 text-white/50 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div>
                <h2 className="text-xl font-medium text-white font-secondary">Upload Document</h2>
                <p className="text-xs text-white/50 mt-1">
                  Supported formats: PDF, DOCX, PNG, JPG, TXT (Max 50MB)
                </p>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) setUploadFile(f);
                }}
                className="border-2 border-dashed border-white/20 rounded-xl p-8 flex flex-col items-center justify-center text-center hover:bg-white/5 hover:border-[#ABFF02]/50 transition-colors cursor-pointer group"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setUploadFile(f);
                  }}
                />
                <div className="w-11 h-11 bg-white/5 rounded-full flex items-center justify-center mb-3 group-hover:bg-[#ABFF02]/10 group-hover:text-[#ABFF02] transition-colors text-white/40">
                  <Upload className="w-5 h-5" />
                </div>
                {uploadFile ? (
                  <>
                    <p className="text-sm font-medium text-[#ABFF02]">{uploadFile.name}</p>
                    <p className="text-xs text-white/50 font-mono mt-1">{formatBytes(uploadFile.size)}</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-white mb-1">Drag and drop your file here</p>
                    <p className="text-xs text-white/40 font-mono">or click to browse local filesystem</p>
                  </>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">
                  Document Title (Optional)
                </label>
                <input
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder="Defaults to original filename"
                  className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Project</label>
                  <select
                    required
                    value={uploadProjectId}
                    onChange={(e) => {
                      setUploadProjectId(e.target.value);
                      setUploadParcelId("");
                    }}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Parcel (Optional)</label>
                  <select
                    value={uploadParcelId}
                    onChange={(e) => setUploadParcelId(e.target.value)}
                    className="w-full p-2.5 bg-black/50 border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="">Project-Wide Document</option>
                    {parcels
                      .filter((pc) => !uploadProjectId || pc.projectId === uploadProjectId)
                      .map((pc) => (
                        <option key={pc.id} value={pc.id}>
                          {pc.code} — {pc.ownerName}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Document Type</label>
                  <input
                    readOnly
                    value="Land Acquisition Proposal"
                    className="w-full p-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white/90 cursor-default"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-white/50 uppercase mb-1">Category</label>
                  <input
                    readOnly
                    value="Legal"
                    className="w-full p-2.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white/90 cursor-default"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer hover:border-[#ABFF02]/40 transition-colors">
                <input
                  type="checkbox"
                  checked={autoRunAi}
                  onChange={(e) => setAutoRunAi(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-black/50 text-[#ABFF02] focus:ring-[#ABFF02]"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-white flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-[#ABFF02]" />
                    Auto-run Spatial AI & Sync WebGIS on upload
                  </div>
                  <p className="text-[11px] text-white/50 leading-relaxed">
                    Extracts polygon corner coordinates, intersects local cadastral JSON plots, fetches landowners, and updates WebGIS & Families automatically.
                  </p>
                </div>
              </label>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-white hover:bg-white/10 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="px-4 py-2 text-sm font-medium bg-[#ABFF02] text-black hover:bg-[#bbf041] rounded-lg transition-colors shadow-[0_0_15px_rgba(171,255,2,0.1)] flex items-center gap-2 disabled:opacity-50"
                >
                  {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Upload to Vault
                </button>
              </div>
            </motion.form>
          </div>
        )}

        {/* Document Viewer Modal */}
        {(selectedDocument || detailLoading) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#052424]/90 backdrop-blur-md"
              onClick={() => setSelectedDocument(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-6xl h-[90vh] bg-black border border-white/10 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden"
            >
              {detailLoading && !selectedDocument ? (
                <div className="flex-1 flex items-center justify-center text-white/60 gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Loading document stream...
                </div>
              ) : (
                selectedDocument && (
                  <>
                    {/* Left Side - Live File Stream Viewer */}
                    <div className="flex-1 bg-[#141919] flex flex-col relative border-r border-white/10 min-h-[340px]">
                      <div className="p-3.5 border-b border-white/10 bg-black/60 flex flex-wrap justify-between items-center gap-2 z-10">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-white/5 rounded text-[#ABFF02]">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-medium text-white truncate max-w-[200px] sm:max-w-xs">
                              {selectedDocument.name}
                            </h3>
                            <p className="text-[10px] text-white/40 font-mono mt-0.5">
                              {selectedDocument.code} • v{activeVersion} • {formatBytes(selectedDocument.size)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg border border-white/10">
                            {selectedDocument.versions.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => setActiveVersion(v.version)}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                                  activeVersion === v.version
                                    ? "bg-[#ABFF02] text-black font-semibold"
                                    : "text-white/60 hover:text-white"
                                }`}
                              >
                                v{v.version}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowVersionForm((prev) => !prev)}
                            className="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded text-xs text-white flex items-center gap-1"
                          >
                            <History className="w-3.5 h-3.5" /> New Version
                          </button>
                          <a
                            href={`/api/documents/${selectedDocument.id}/download?version=${activeVersion}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 bg-white/5 hover:bg-white/10 text-white/70 hover:text-[#ABFF02] rounded transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        </div>
                      </div>

                      {showVersionForm && (
                        <form
                          onSubmit={handleVersionSubmit}
                          className="p-3.5 border-b border-white/10 bg-[#0a1414] flex flex-wrap items-center gap-2 z-10"
                        >
                          <input
                            type="file"
                            required
                            accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"
                            onChange={(e) => setVersionFile(e.target.files?.[0] || null)}
                            className="text-xs text-white/70 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-white/10 file:text-white"
                          />
                          <input
                            value={versionSummary}
                            onChange={(e) => setVersionSummary(e.target.value)}
                            placeholder="Revision summary (e.g. Updated survey map annexure)"
                            className="flex-1 min-w-[180px] p-1.5 bg-black/50 border border-white/10 rounded text-xs text-white"
                          />
                          <button
                            type="submit"
                            disabled={versionUploading || !versionFile}
                            className="px-3 py-1.5 bg-[#ABFF02] text-black font-semibold rounded text-xs disabled:opacity-50"
                          >
                            {versionUploading ? "Uploading..." : `Upload v${selectedDocument.versionsCount + 1}`}
                          </button>
                        </form>
                      )}

                      <div className="flex-1 relative bg-[#111]">
                        {selectedDocument.mimeType === "application/pdf" ||
                        selectedDocument.mimeType === "text/plain" ? (
                          <iframe
                            key={previewUrl}
                            src={previewUrl}
                            className="w-full h-full border-0 bg-white"
                            title={selectedDocument.name}
                          />
                        ) : selectedDocument.mimeType.startsWith("image/") ? (
                          <div className="w-full h-full flex items-center justify-center p-6 overflow-auto">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={previewUrl}
                              alt={selectedDocument.name}
                              className="max-w-full max-h-full rounded shadow-xl object-contain"
                            />
                          </div>
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
                            <FileText className="w-12 h-12 text-white/30 mb-3" />
                            <p className="text-sm text-white/80 mb-2">
                              Browser preview unavailable for {selectedDocument.mimeType}
                            </p>
                            <a
                              href={`/api/documents/${selectedDocument.id}/download?version=${activeVersion}`}
                              className="px-4 py-2 bg-[#ABFF02] text-black rounded-lg text-xs font-semibold"
                            >
                              Download File to View
                            </a>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Side - Metadata, Version History & AI Findings */}
                    <div className="w-full md:w-96 bg-[#0a1414] flex flex-col shrink-0">
                      <div className="p-4 border-b border-white/10 flex items-center justify-between">
                        <h3 className="text-sm font-medium text-white flex items-center gap-2">
                          <Brain className="w-4 h-4 text-[#FB6B3C]" />
                          Vault Metadata & AI Audit
                        </h3>
                        <button
                          onClick={() => setSelectedDocument(null)}
                          className="p-1.5 text-white/40 hover:text-white rounded bg-white/5 hover:bg-white/10 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                        {/* Status Card */}
                        <div className="bg-black/40 border border-white/5 rounded-xl p-4 relative overflow-hidden">
                          <p className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-1">
                            AI Verification Status
                          </p>
                          <div className="flex items-center justify-between">
                            <p
                              className={`text-lg font-medium font-secondary capitalize ${
                                selectedDocument.aiStatus === "verified"
                                  ? "text-[#5DFBC1]"
                                  : selectedDocument.aiStatus === "flagged"
                                    ? "text-[#FB6B3C]"
                                    : "text-white"
                              }`}
                            >
                              {selectedDocument.aiStatus}
                            </p>
                            {renderAiBadge(selectedDocument.aiStatus)}
                          </div>
                          <p className="text-xs text-white/50 mt-1">
                            SHA-256: <span className="font-mono">{selectedDocument.checksumSha256.slice(0, 16)}...</span>
                          </p>
                        </div>

                        {infoMsg && (
                          <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-200 text-xs leading-relaxed">
                            {infoMsg}
                          </div>
                        )}

                        {/* Metadata */}
                        <div>
                          <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2.5 flex items-center gap-1.5">
                            <FileCheck className="w-3 h-3" /> Document Attributes
                          </h4>
                          <div className="space-y-2">
                            <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                              <span className="text-xs text-white/50">Doc Type</span>
                              <span className="text-xs font-mono text-[#ABFF02] bg-[#ABFF02]/10 px-1.5 py-0.5 rounded">
                                {selectedDocument.type}
                              </span>
                            </div>
                            <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                              <span className="text-xs text-white/50">Confidence</span>
                              <span className="text-xs font-mono text-white">
                                {selectedDocument.latestRunConfidence
                                  ? `${selectedDocument.latestRunConfidence}%`
                                  : "—"}
                              </span>
                            </div>
                            <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                              <span className="text-xs text-white/50">Project</span>
                              <span className="text-xs text-white font-secondary truncate max-w-[150px] text-right">
                                {selectedDocument.projectName}
                              </span>
                            </div>
                            {selectedDocument.parcelCode && (
                              <div className="flex justify-between items-center p-2.5 bg-white/5 rounded-lg border border-white/5">
                                <span className="text-xs text-white/50">Parcel</span>
                                <span className="text-xs font-mono text-white">{selectedDocument.parcelCode}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Version History */}
                        <div>
                          <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2.5 flex items-center gap-1.5">
                            <History className="w-3 h-3" /> Version History ({selectedDocument.versions.length})
                          </h4>
                          <div className="space-y-2">
                            {selectedDocument.versions.map((v) => (
                              <div
                                key={v.id}
                                className="p-2.5 bg-white/[0.03] border border-white/5 rounded-lg text-xs flex justify-between items-center"
                              >
                                <div>
                                  <span className="font-mono text-[#ABFF02]">v{v.version}</span>
                                  <span className="text-white/70 ml-2">{v.changes}</span>
                                  <p className="text-[10px] text-white/40 mt-0.5">
                                    {v.uploadedBy} • {new Date(v.uploadedAt).toLocaleDateString("en-IN")}
                                  </p>
                                </div>
                                <span className="font-mono text-[10px] text-white/40">{formatBytes(v.size)}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* AI Findings */}
                        <div>
                          <h4 className="text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2.5 flex items-center gap-1.5">
                            <AlertTriangle className="w-3 h-3" /> AI Findings ({selectedDocument.findings.length})
                          </h4>
                          {selectedDocument.findings.length > 0 ? (
                            <div className="space-y-2.5">
                              {selectedDocument.findings.map((f) => (
                                <div
                                  key={f.id}
                                  className={`p-3 rounded-lg border ${
                                    f.status === "open"
                                      ? "bg-[#FB6B3C]/10 border-[#FB6B3C]/25"
                                      : "bg-white/5 border-white/10"
                                  }`}
                                >
                                  <div className="flex justify-between items-center mb-1">
                                    <p className="text-xs font-medium text-white">{f.title}</p>
                                    <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/40 text-white/70">
                                      {f.status}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-white/60 leading-relaxed">{f.description}</p>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="p-4 text-center border border-dashed border-white/10 rounded-lg">
                              <Activity className="w-5 h-5 text-white/20 mx-auto mb-1.5" />
                              <p className="text-xs text-white/40">
                                No discrepancies recorded yet for this document.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="p-4 border-t border-white/10 bg-black/20 space-y-2">
                        <button
                          type="button"
                          disabled={aiTriggering}
                          onClick={() => void handleTriggerAiAudit()}
                          className="w-full py-2.5 bg-[#FB6B3C] hover:bg-[#ff7a4f] text-white font-medium rounded-lg text-sm transition-colors shadow-[0_0_15px_rgba(251,107,60,0.2)] flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                          {aiTriggering && <Loader2 className="w-4 h-4 animate-spin" />}
                          Run AI Audit Pipeline
                        </button>
                        {selectedDocument.aiRuns.length > 0 && (
                          <Link
                            href={`/ai-review?runId=${selectedDocument.aiRuns[0].id}`}
                            className="block w-full text-center py-2 bg-white/5 hover:bg-white/10 text-white/80 font-medium rounded-lg text-xs transition-colors border border-white/10"
                          >
                            Open Full Console in AI Review
                          </Link>
                        )}
                        {selectedDocument.projectId && (
                          <Link
                            href={`/map?projectId=${selectedDocument.projectId}`}
                            className="block w-full text-center py-2 bg-[#ABFF02]/10 hover:bg-[#ABFF02]/20 text-[#ABFF02] font-medium rounded-lg text-xs transition-colors border border-[#ABFF02]/30"
                          >
                            View Synced Plots in WebGIS Tracking
                          </Link>
                        )}
                      </div>
                    </div>
                  </>
                )
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
