import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { verifyAiCallbackSignature } from '@/lib/server/ai-client';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const callbackSchema = z.object({
  runId: z.string().min(1),
  documentId: z.string().min(1),
  projectId: z.string().min(1),
  status: z.enum(['completed', 'failed']),
  classification: z.string().optional().nullable(),
  confidence: z.coerce.number().min(0).max(1).optional(),
  findingsCount: z.coerce.number().int().min(0).default(0),
  rulesRun: z.coerce.number().int().min(0).default(42),
  modelUsed: z.string().optional().nullable(),
  summary: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    const sig = request.headers.get('x-service-signature');
    if (!verifyAiCallbackSignature(rawBody, sig)) {
      return NextResponse.json({ error: 'Invalid service signature.' }, { status: 401 });
    }

    const input = callbackSchema.parse(JSON.parse(rawBody.toString('utf-8')));
    const pool = getPool();

    const docRes = await pool.query<{ name: string; code: string }>(
      'SELECT name, code FROM documents WHERE id::text = $1 LIMIT 1',
      [input.documentId]
    );
    const docName = docRes.rows[0]?.name || input.documentId;

    const notifType = input.findingsCount > 0 ? 'warning' : 'success';
    const title =
      input.findingsCount > 0
        ? `AI Audit Flagged ${input.findingsCount} Finding(s)`
        : 'AI Verification Passed';

    await pool.query(
      `INSERT INTO notifications (target_role, type, title, message, action_url)
       VALUES ('district_authority', $1, $2, $3, $4)`,
      [
        notifType,
        title,
        `${docName}: ${input.summary || `${input.findingsCount} finding(s) across ${input.rulesRun} rules`}`,
        `/ai-review?runId=${input.runId}`,
      ]
    );

    await writeAuditLog({
      action: 'AI_RUN_COMPLETED',
      module: 'ai',
      severity: input.findingsCount > 0 ? 'warning' : 'info',
      entity: 'AIRun',
      entityId: input.runId,
      userId: null,
      userName: `AI Agent (${input.modelUsed || 'langgraph'})`,
      userRole: 'system_ai',
      details: `${docName} classified as ${input.classification || 'other'} (${Math.round((input.confidence ?? 0) * 100)}%); ${input.findingsCount} finding(s) generated.`,
      metadata: {
        runId: input.runId,
        documentId: input.documentId,
        findingsCount: input.findingsCount,
        rulesRun: input.rulesRun,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
