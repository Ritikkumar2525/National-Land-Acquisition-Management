import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';
import { queryAiRunDetail } from '@/lib/server/ai-client';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ runId: string }> }
) {
  try {
    await requireAuth();
    const { runId } = await context.params;
    const run = await queryAiRunDetail(runId);

    if (!run) {
      return NextResponse.json({ error: 'AI run not found.' }, { status: 404 });
    }

    return NextResponse.json({ run });
  } catch (err) {
    return handleApiError(err);
  }
}
