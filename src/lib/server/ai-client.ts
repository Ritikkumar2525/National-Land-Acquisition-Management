import crypto from 'node:crypto';
import { getPool } from '@/db';
import { writeAuditLog } from '@/lib/server/audit';

export const AI_PIPELINE_STEPS = [
  'upload',
  'parse',
  'classify',
  'extract',
  'self_check',
  'investigate',
  'compare',
  'findings',
  'review',
] as const;

export interface QueuedAiRunDocument {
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
}

export async function queueAiRunForDocument(params: {
  document: QueuedAiRunDocument;
  actor: { id: string | null; name: string; role: string };
  ipAddress?: string | null;
  action?: string;
}): Promise<{ runId: string; runCode: string; dispatched: boolean; error?: string }> {
  const { document: doc, actor } = params;
  const pool = getPool();
  const runId = crypto.randomUUID();
  const runCode = `AIRUN-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO ai_runs (
        id, code, document_id, document_version, project_id,
        status, current_step, progress, model_used
      )
      VALUES ($1, $2, $3, $4, $5, 'queued', 'upload', 0, 'langgraph-groq')`,
      [runId, runCode, doc.id, doc.current_version, doc.project_id]
    );

    for (let i = 0; i < AI_PIPELINE_STEPS.length; i++) {
      await client.query(
        `INSERT INTO ai_run_steps (run_id, step_order, step_key, status)
         VALUES ($1, $2, $3, 'pending')`,
        [runId, i + 1, AI_PIPELINE_STEPS[i]]
      );
    }

    await client.query(`UPDATE documents SET ai_status = 'queued' WHERE id = $1`, [doc.id]);

    await writeAuditLog(
      {
        action: params.action || 'TRIGGER_AI_AUDIT',
        module: 'ai',
        severity: 'info',
        entity: 'AIRun',
        entityId: runCode,
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        details: `Queued AI verification run ${runCode} for ${doc.name} (${doc.code})`,
        ipAddress: params.ipAddress ?? null,
      },
      client
    );

    await client.query('COMMIT');
  } catch (innerErr) {
    await client.query('ROLLBACK');
    throw innerErr;
  } finally {
    client.release();
  }

  const callbackBase = (process.env.NEXT_APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
  const dispatch = await dispatchRunToPythonAgent({
    runId,
    runCode,
    documentId: doc.id,
    documentVersion: doc.current_version,
    documentName: doc.name,
    documentTypeHint: doc.type,
    mimeType: doc.mime_type,
    projectId: doc.project_id,
    parcelId: doc.parcel_id,
    storageKey: doc.storage_key,
    checksumSha256: doc.checksum_sha256,
    callbackUrl: `${callbackBase}/api/ai/internal/callback`,
  });

  if (!dispatch.dispatched) {
    await pool.query(
      `UPDATE ai_runs
       SET status = 'failed', error_message = $1, completed_at = now()
       WHERE id = $2`,
      [`Python AI service unreachable (${dispatch.error || 'unknown error'})`, runId]
    );
    await pool.query('UPDATE documents SET ai_status = $1 WHERE id = $2', [
      doc.ai_status === 'queued' ? 'pending' : doc.ai_status,
      doc.id,
    ]);
    return { runId, runCode, dispatched: false, error: dispatch.error };
  }

  return { runId, runCode, dispatched: true };
}

function getWebhookSecret(): string {
  return process.env.INTERNAL_WEBHOOK_SECRET || 'nlams_dev_hmac_secret_change_me';
}

export function getAiServiceUrl(): string {
  return (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
}

export function signAiServicePayload(rawBody: string | Buffer): string {
  return crypto
    .createHmac('sha256', getWebhookSecret())
    .update(rawBody)
    .digest('hex');
}

export function verifyAiCallbackSignature(rawBody: Buffer, signatureHeader: string | null): boolean {
  if (!signatureHeader) return false;
  const expected = signAiServicePayload(rawBody);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signatureHeader.trim(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function dispatchRunToPythonAgent(payload: {
  runId: string;
  runCode: string;
  documentId: string;
  documentVersion: number;
  documentName: string;
  documentTypeHint: string | null;
  mimeType: string;
  projectId: string;
  parcelId: string | null;
  storageKey: string;
  checksumSha256: string;
  callbackUrl: string;
}): Promise<{ dispatched: boolean; status?: number; error?: string }> {
  const url = `${getAiServiceUrl()}/api/v1/runs`;
  const rawBody = JSON.stringify(payload);
  const signature = signAiServicePayload(rawBody);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Signature': signature,
      },
      body: rawBody,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { dispatched: false, status: res.status, error: txt || `HTTP ${res.status}` };
    }
    return { dispatched: true, status: res.status };
  } catch (err) {
    return {
      dispatched: false,
      error: err instanceof Error ? err.message : 'Unable to reach Python AI service',
    };
  }
}

export async function queryAiRunDetail(runIdOrLatest: string) {
  const pool = getPool();
  const isLatest = runIdOrLatest === 'latest';
  const runRes = await pool.query<{
    id: string;
    code: string;
    slug_id: string | null;
    document_id: string;
    document_version: number;
    project_id: string;
    status: string;
    current_step: string;
    progress: number;
    classification: string | null;
    confidence: string;
    pages_processed: number;
    rules_run: number;
    processing_time_ms: number | null;
    model_used: string | null;
    extracted_fields: Record<string, unknown>;
    agent_summary: string | null;
    error_message: string | null;
    started_at: string;
    completed_at: string | null;
    document_name: string;
    document_code: string;
    document_type: string;
    document_ai_status: string;
    project_name: string;
    project_code: string;
  }>(
    `SELECT
      ar.id, ar.code, ar.slug_id, ar.document_id, ar.document_version, ar.project_id,
      ar.status, ar.current_step, ar.progress, ar.classification, ar.confidence::text,
      ar.pages_processed, ar.rules_run, ar.processing_time_ms, ar.model_used,
      ar.extracted_fields, ar.agent_summary, ar.error_message,
      ar.started_at::text, ar.completed_at::text,
      d.name AS document_name, d.code AS document_code, d.type AS document_type, d.ai_status AS document_ai_status,
      pr.name AS project_name, pr.code AS project_code
     FROM ai_runs ar
     INNER JOIN documents d ON d.id = ar.document_id
     INNER JOIN projects pr ON pr.id = ar.project_id
     ${isLatest ? '' : 'WHERE ar.id::text = $1 OR ar.slug_id = $1 OR ar.code = $1'}
     ORDER BY ar.started_at DESC
     LIMIT 1`,
    isLatest ? [] : [runIdOrLatest]
  );

  const run = runRes.rows[0];
  if (!run) return null;

  const [stepsRes, findingsRes] = await Promise.all([
    pool.query<{
      step_order: number;
      step_key: string;
      status: string;
      duration_ms: number | null;
      detail_json: Record<string, unknown>;
      started_at: string | null;
      completed_at: string | null;
    }>(
      `SELECT step_order, step_key, status, duration_ms, detail_json,
              started_at::text, completed_at::text
       FROM ai_run_steps
       WHERE run_id = $1
       ORDER BY step_order ASC`,
      [run.id]
    ),
    pool.query<{
      id: string;
      code: string;
      type: string;
      severity: string;
      title: string;
      description: string;
      evidence: Record<string, unknown>;
      recommendation: string;
      status: string;
      resolution_action: string | null;
      resolution_note: string | null;
      created_at: string;
    }>(
      `SELECT id, code, type, severity, title, description, evidence, recommendation,
              status, resolution_action, resolution_note, created_at::text
       FROM ai_findings
       WHERE run_id = $1
       ORDER BY
         CASE WHEN status = 'open' THEN 0 ELSE 1 END,
         CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
         created_at ASC`,
      [run.id]
    ),
  ]);

  return {
    id: run.id,
    code: run.code,
    slugId: run.slug_id,
    documentId: run.document_id,
    documentVersion: run.document_version,
    documentName: run.document_name,
    documentCode: run.document_code,
    documentType: run.document_type,
    documentAiStatus: run.document_ai_status,
    projectId: run.project_id,
    projectName: run.project_name,
    projectCode: run.project_code,
    status: run.status,
    currentStep: run.current_step,
    progress: run.progress,
    classification: run.classification,
    confidence: Number(run.confidence),
    pagesProcessed: run.pages_processed,
    rulesRun: run.rules_run,
    processingTimeMs: run.processing_time_ms,
    modelUsed: run.model_used,
    extractedFields: run.extracted_fields,
    agentSummary: run.agent_summary,
    errorMessage: run.error_message,
    startedAt: run.started_at,
    completedAt: run.completed_at,
    steps: stepsRes.rows.map((s) => ({
      order: s.step_order,
      key: s.step_key,
      status: s.status,
      durationMs: s.duration_ms,
      detail: s.detail_json,
      startedAt: s.started_at,
      completedAt: s.completed_at,
    })),
    findings: findingsRes.rows.map((f) => ({
      id: f.id,
      code: f.code,
      type: f.type,
      severity: f.severity,
      title: f.title,
      description: f.description,
      evidence: f.evidence,
      recommendation: f.recommendation,
      status: f.status,
      resolutionAction: f.resolution_action,
      resolutionNote: f.resolution_note,
      createdAt: f.created_at,
    })),
  };
}
