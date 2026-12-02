import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import { DOCUMENT_CATEGORIES, DOCUMENT_TYPES } from '@/lib/server/documents';

const patchDocumentSchema = z.object({
  status: z.enum(['active', 'archived']).optional(),
  type: z.enum(DOCUMENT_TYPES).optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  name: z.string().trim().min(1).max(200).optional(),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    await requireAuth();
    const { documentId } = await context.params;
    const pool = getPool();

    const docRes = await pool.query<{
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
    }>(
      `SELECT
        d.id, d.code, d.slug_id, d.project_id, pr.code AS project_code, pr.name AS project_name,
        d.parcel_id, pc.code AS parcel_code,
        d.name, d.type, d.category, d.mime_type, d.size_bytes::text, d.checksum_sha256,
        d.status, d.ai_status, d.current_version, u.name AS uploaded_by_name, d.uploaded_at::text
       FROM documents d
       INNER JOIN projects pr ON pr.id = d.project_id
       LEFT JOIN parcels pc ON pc.id = d.parcel_id
       LEFT JOIN users u ON u.id = d.uploaded_by
       WHERE d.id::text = $1 OR d.slug_id = $1 OR d.code = $1
       LIMIT 1`,
      [documentId]
    );

    const doc = docRes.rows[0];
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const [versionsRes, runsRes, findingsRes] = await Promise.all([
      pool.query<{
        id: string;
        version_number: number;
        size_bytes: string;
        checksum_sha256: string;
        changes_summary: string;
        uploaded_by_name: string | null;
        uploaded_at: string;
      }>(
        `SELECT dv.id, dv.version_number, dv.size_bytes::text, dv.checksum_sha256,
                dv.changes_summary, u.name AS uploaded_by_name, dv.uploaded_at::text
         FROM document_versions dv
         LEFT JOIN users u ON u.id = dv.uploaded_by
         WHERE dv.document_id = $1
         ORDER BY dv.version_number DESC`,
        [doc.id]
      ),
      pool.query<{
        id: string;
        code: string;
        status: string;
        current_step: string;
        progress: number;
        classification: string | null;
        confidence: string;
        extracted_fields: Record<string, unknown>;
        started_at: string;
        completed_at: string | null;
      }>(
        `SELECT id, code, status, current_step, progress, classification, confidence::text,
                extracted_fields, started_at::text, completed_at::text
         FROM ai_runs
         WHERE document_id = $1
         ORDER BY started_at DESC`,
        [doc.id]
      ),
      pool.query<{
        id: string;
        run_id: string;
        type: string;
        severity: string;
        title: string;
        description: string;
        evidence: Record<string, unknown>;
        recommendation: string;
        status: string;
      }>(
        `SELECT id, run_id, type, severity, title, description,
                evidence, recommendation, status
         FROM ai_findings
         WHERE document_id = $1
         ORDER BY created_at DESC`,
        [doc.id]
      ),
    ]);

    return NextResponse.json({
      document: {
        id: doc.id,
        code: doc.code,
        slugId: doc.slug_id,
        projectId: doc.project_id,
        projectCode: doc.project_code,
        projectName: doc.project_name,
        parcelId: doc.parcel_id,
        parcelCode: doc.parcel_code,
        name: doc.name,
        type: doc.type,
        category: doc.category,
        mimeType: doc.mime_type,
        size: Number(doc.size_bytes),
        checksumSha256: doc.checksum_sha256,
        status: doc.status,
        aiStatus: doc.ai_status,
        aiProcessed: doc.ai_status === 'verified' || doc.ai_status === 'flagged',
        versionsCount: doc.current_version,
        uploadedByName: doc.uploaded_by_name || 'System User',
        uploadedAt: doc.uploaded_at,
        latestRunConfidence: runsRes.rows[0]
          ? Number((Number(runsRes.rows[0].confidence) * 100).toFixed(1))
          : null,
        versions: versionsRes.rows.map((v) => ({
          id: v.id,
          version: v.version_number,
          size: Number(v.size_bytes),
          checksumSha256: v.checksum_sha256,
          changes: v.changes_summary,
          uploadedBy: v.uploaded_by_name || 'System User',
          uploadedAt: v.uploaded_at,
        })),
        aiRuns: runsRes.rows.map((r) => ({
          id: r.id,
          code: r.code,
          status: r.status,
          currentStep: r.current_step,
          progress: r.progress,
          classification: r.classification,
          confidence: Number((Number(r.confidence) * 100).toFixed(1)),
          extractedFields: r.extracted_fields,
          startedAt: r.started_at,
          completedAt: r.completed_at,
        })),
        findings: findingsRes.rows.map((f) => ({
          id: f.id,
          runId: f.run_id,
          type: f.type,
          severity: f.severity,
          title: f.title,
          description: f.description,
          systemValue:
            typeof f.evidence?.systemValue === 'string' || typeof f.evidence?.systemValue === 'number'
              ? String(f.evidence.systemValue)
              : null,
          documentValue:
            typeof f.evidence?.documentValue === 'string' || typeof f.evidence?.documentValue === 'number'
              ? String(f.evidence.documentValue)
              : null,
          recommendation: f.recommendation,
          confidence:
            typeof f.evidence?.confidence === 'number'
              ? f.evidence.confidence
              : runsRes.rows[0]
                ? Number((Number(runsRes.rows[0].confidence) * 100).toFixed(1))
                : 0,
          status: f.status,
        })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'implementing_agency',
      'admin',
    ]);
    const { documentId } = await context.params;
    const body = await request.json();
    const input = patchDocumentSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const docRes = await client.query<{ id: string; code: string; name: string; status: string }>(
        `SELECT id, code, name, status
         FROM documents
         WHERE id::text = $1 OR slug_id = $1 OR code = $1
         LIMIT 1
         FOR UPDATE`,
        [documentId]
      );
      const doc = docRes.rows[0];
      if (!doc) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
      }

      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.status !== undefined) {
        values.push(input.status);
        updates.push(`status = $${values.length}`);
      }
      if (input.type !== undefined) {
        values.push(input.type);
        updates.push(`type = $${values.length}`);
      }
      if (input.category !== undefined) {
        values.push(input.category);
        updates.push(`category = $${values.length}`);
      }
      if (input.name !== undefined) {
        values.push(input.name);
        updates.push(`name = $${values.length}`);
      }

      if (updates.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'No document updates provided.' }, { status: 400 });
      }

      values.push(doc.id);
      await client.query(
        `UPDATE documents SET ${updates.join(', ')} WHERE id = $${values.length}`,
        values
      );

      await writeAuditLog(
        {
          action: input.status === 'archived' ? 'ARCHIVE_DOCUMENT' : 'UPDATE_DOCUMENT',
          module: 'documents',
          severity: 'info',
          entity: 'Document',
          entityId: doc.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Updated document ${doc.name} (${doc.code})`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({ ok: true, id: doc.id, code: doc.code, status: input.status ?? doc.status });
    } catch (innerErr) {
      await client.query('ROLLBACK');
      throw innerErr;
    } finally {
      client.release();
    }
  } catch (err) {
    return handleApiError(err);
  }
}
