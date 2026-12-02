import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';
import { queueAiRunForDocument } from '@/lib/server/ai-client';

const triggerRunSchema = z.object({
  documentId: z.string().min(1),
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const documentId = (sp.get('documentId') || '').trim();

    const pool = getPool();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (projectId && projectId !== 'all') {
      params.push(projectId);
      const idx = params.length;
      conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
    }
    if (documentId) {
      params.push(documentId);
      const idx = params.length;
      conditions.push(`(d.id::text = $${idx} OR d.slug_id = $${idx} OR d.code = $${idx})`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await pool.query<{
      id: string;
      code: string;
      slug_id: string | null;
      document_id: string;
      document_name: string;
      project_id: string;
      project_name: string;
      status: string;
      current_step: string;
      progress: number;
      classification: string | null;
      confidence: string;
      model_used: string | null;
      started_at: string;
      completed_at: string | null;
      open_findings_count: string;
      total_findings_count: string;
    }>(
      `SELECT
        ar.id, ar.code, ar.slug_id, ar.document_id, d.name AS document_name,
        ar.project_id, pr.name AS project_name, ar.status, ar.current_step,
        ar.progress, ar.classification, ar.confidence::text, ar.model_used,
        ar.started_at::text, ar.completed_at::text,
        (SELECT COUNT(*)::text FROM ai_findings af WHERE af.run_id = ar.id AND af.status = 'open') AS open_findings_count,
        (SELECT COUNT(*)::text FROM ai_findings af WHERE af.run_id = ar.id) AS total_findings_count
       FROM ai_runs ar
       INNER JOIN documents d ON d.id = ar.document_id
       INNER JOIN projects pr ON pr.id = ar.project_id
       ${whereClause}
       ORDER BY ar.started_at DESC
       LIMIT 30`,
      params
    );

    return NextResponse.json({
      runs: res.rows.map((r) => ({
        id: r.id,
        code: r.code,
        slugId: r.slug_id,
        documentId: r.document_id,
        documentName: r.document_name,
        projectId: r.project_id,
        projectName: r.project_name,
        status: r.status,
        currentStep: r.current_step,
        progress: r.progress,
        classification: r.classification,
        confidence: Number(r.confidence),
        modelUsed: r.model_used,
        startedAt: r.started_at,
        completedAt: r.completed_at,
        openFindingsCount: Number(r.open_findings_count),
        totalFindingsCount: Number(r.total_findings_count),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth([
      'central_ministry',
      'state_government',
      'district_authority',
      'implementing_agency',
      'admin',
    ]);
    const body = await request.json();
    const { documentId } = triggerRunSchema.parse(body);
    const meta = getRequestMeta(request);

    const pool = getPool();
    const docRes = await pool.query<{
      id: string;
      code: string;
      project_id: string;
      parcel_id: string | null;
      name: string;
      type: string;
      mime_type: string;
      storage_key: string;
      checksum_sha256: string;
      current_version: number;
      ai_status: string;
    }>(
      `SELECT id, code, project_id, parcel_id, name, type, mime_type,
              storage_key, checksum_sha256, current_version, ai_status
       FROM documents
       WHERE id::text = $1 OR slug_id = $1 OR code = $1
       LIMIT 1`,
      [documentId]
    );
    const doc = docRes.rows[0];
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    const result = await queueAiRunForDocument({
      document: doc,
      actor: { id: auth.user.id, name: auth.user.name, role: auth.user.role },
      ipAddress: meta.ipAddress,
    });

    if (!result.dispatched) {
      return NextResponse.json(
        {
          error: `Python AI service unavailable (${result.error || 'connection refused'}). Start ai-service on ${process.env.AI_SERVICE_URL || 'http://localhost:8000'}.`,
          code: 'AI_SERVICE_UNAVAILABLE',
          runId: result.runId,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { ok: true, runId: result.runId, code: result.runCode, status: 'queued' },
      { status: 202 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
