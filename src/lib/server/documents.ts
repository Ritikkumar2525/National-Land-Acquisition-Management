import path from 'node:path';
import { getPool } from '@/db';
import { uploadBufferToS3 } from '@/lib/server/storage';

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const DOCUMENT_TYPES = [
  'land_acquisition_proposal',
  'survey_report',
  'land_record',
  'compensation_document',
  'approval_document',
  'rr_document',
  'possession_document',
  'other',
] as const;

export const DOCUMENT_CATEGORIES = [
  'legal',
  'technical',
  'financial',
  'administrative',
] as const;

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.txt': 'text/plain',
};

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'image/jpeg',
  'text/plain',
]);

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'document.pdf').trim();
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, '_').replace(/^_+/, '');
  return (cleaned || 'document.pdf').slice(0, 120);
}

export function resolveValidatedUploadFile(file: File): {
  safeName: string;
  mimeType: string;
} {
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new UploadValidationError('A valid file attachment is required.');
  }
  if (file.size <= 0) {
    throw new UploadValidationError('Uploaded file cannot be empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new UploadValidationError('File size exceeds maximum limit of 50 MB.');
  }

  const safeName = sanitizeFilename(file.name);
  const ext = path.extname(safeName).toLowerCase();
  const inferredMime = MIME_BY_EXT[ext];
  const providedMime = (file.type || '').toLowerCase();

  const resolvedMime = ALLOWED_MIME_TYPES.has(providedMime)
    ? providedMime
    : inferredMime && ALLOWED_MIME_TYPES.has(inferredMime)
      ? inferredMime
      : '';

  if (!resolvedMime) {
    throw new UploadValidationError(
      'Unsupported file format. Allowed: PDF, DOCX, PNG, JPG, TXT.'
    );
  }

  return { safeName, mimeType: resolvedMime };
}

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadValidationError';
  }
}

export async function storeDocumentVersionObject(params: {
  projectId: string;
  documentId: string;
  versionNumber: number;
  safeName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  const key = `projects/${params.projectId}/documents/${params.documentId}/v${params.versionNumber}_${params.safeName}`;
  return uploadBufferToS3({
    key,
    body: params.buffer,
    contentType: params.mimeType,
  });
}

export interface DocumentListItemDto {
  id: string;
  code: string;
  slugId: string | null;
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

export async function queryDocuments(filters: {
  projectId?: string;
  category?: string;
  type?: string;
  aiStatus?: string;
  status?: string;
  search?: string;
}): Promise<DocumentListItemDto[]> {
  const pool = getPool();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.projectId && filters.projectId !== 'all') {
    params.push(filters.projectId);
    const idx = params.length;
    conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
  }
  if (filters.category && filters.category !== 'all') {
    params.push(filters.category);
    conditions.push(`d.category = $${params.length}`);
  }
  if (filters.type && filters.type !== 'all') {
    params.push(filters.type);
    conditions.push(`d.type = $${params.length}`);
  }
  if (filters.aiStatus && filters.aiStatus !== 'all') {
    params.push(filters.aiStatus);
    conditions.push(`d.ai_status = $${params.length}`);
  }
  const effectiveStatus = filters.status || 'active';
  if (effectiveStatus !== 'all') {
    params.push(effectiveStatus);
    conditions.push(`d.status = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(d.name ILIKE $${idx} OR d.code ILIKE $${idx} OR d.type ILIKE $${idx} OR pr.name ILIKE $${idx} OR COALESCE(pc.code, '') ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await pool.query<{
    id: string;
    code: string;
    slug_id: string | null;
    project_id: string;
    project_code: string;
    project_name: string;
    parcel_id: string | null;
    parcel_code: string | null;
    name: string;
    type: string;
    category: string;
    mime_type: string;
    size_bytes: string;
    checksum_sha256: string;
    status: string;
    ai_status: string;
    current_version: number;
    uploaded_by_name: string | null;
    uploaded_at: string;
    latest_run_id: string | null;
    latest_confidence: string | null;
    open_findings_count: string;
  }>(
    `SELECT
      d.id, d.code, d.slug_id,
      d.project_id, pr.code AS project_code, pr.name AS project_name,
      d.parcel_id, pc.code AS parcel_code,
      d.name, d.type, d.category, d.mime_type,
      d.size_bytes::text, d.checksum_sha256, d.status, d.ai_status,
      d.current_version, u.name AS uploaded_by_name, d.uploaded_at::text,
      lr.id AS latest_run_id, lr.confidence::text AS latest_confidence,
      (
        SELECT COUNT(*)::text
        FROM ai_findings af
        WHERE af.document_id = d.id AND af.status = 'open'
      ) AS open_findings_count
    FROM documents d
    INNER JOIN projects pr ON pr.id = d.project_id
    LEFT JOIN parcels pc ON pc.id = d.parcel_id
    LEFT JOIN users u ON u.id = d.uploaded_by
    LEFT JOIN LATERAL (
      SELECT ar.id, ar.confidence
      FROM ai_runs ar
      WHERE ar.document_id = d.id
      ORDER BY ar.started_at DESC
      LIMIT 1
    ) lr ON TRUE
    ${whereClause}
    ORDER BY d.uploaded_at DESC, d.code ASC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    slugId: r.slug_id,
    projectId: r.project_id,
    projectCode: r.project_code,
    projectName: r.project_name,
    parcelId: r.parcel_id,
    parcelCode: r.parcel_code,
    name: r.name,
    type: r.type,
    category: r.category,
    mimeType: r.mime_type,
    size: Number(r.size_bytes),
    checksumSha256: r.checksum_sha256,
    status: r.status,
    aiStatus: r.ai_status,
    aiProcessed: r.ai_status === 'verified' || r.ai_status === 'flagged',
    versionsCount: Number(r.current_version),
    uploadedByName: r.uploaded_by_name || 'System User',
    uploadedAt: r.uploaded_at,
    latestRunId: r.latest_run_id,
    latestRunConfidence: r.latest_confidence
      ? Number((Number(r.latest_confidence) * 100).toFixed(1))
      : null,
    openFindingsCount: Number(r.open_findings_count),
  }));
}
