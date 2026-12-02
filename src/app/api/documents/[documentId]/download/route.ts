import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';
import { getS3ObjectBytes } from '@/lib/server/storage';
import { sanitizeFilename } from '@/lib/server/documents';

const INLINE_SAFE_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'text/plain']);

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    await requireAuth();
    const { documentId } = await context.params;
    const sp = request.nextUrl.searchParams;
    const requestedVersion = sp.get('version') ? Number(sp.get('version')) : null;
    const requestedDisposition = sp.get('disposition') === 'inline' ? 'inline' : 'attachment';

    const pool = getPool();
    const docRes = await pool.query<{
      id: string;
      name: string;
      mime_type: string;
      storage_key: string;
      current_version: number;
    }>(
      `SELECT id, name, mime_type, storage_key, current_version
       FROM documents
       WHERE id::text = $1 OR slug_id = $1 OR code = $1
       LIMIT 1`,
      [documentId]
    );
    const doc = docRes.rows[0];
    if (!doc) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }

    let storageKey = doc.storage_key;
    let versionTag = doc.current_version;

    if (requestedVersion && Number.isInteger(requestedVersion) && requestedVersion > 0) {
      const verRes = await pool.query<{ storage_key: string; version_number: number }>(
        'SELECT storage_key, version_number FROM document_versions WHERE document_id = $1 AND version_number = $2 LIMIT 1',
        [doc.id, requestedVersion]
      );
      if (!verRes.rows[0]) {
        return NextResponse.json({ error: `Document version v${requestedVersion} not found.` }, { status: 404 });
      }
      storageKey = verRes.rows[0].storage_key;
      versionTag = verRes.rows[0].version_number;
    }

    const bytes = await getS3ObjectBytes(storageKey);
    const safeName = sanitizeFilename(doc.name);
    const downloadName = versionTag > 1 ? `v${versionTag}_${safeName}` : safeName;
    const disposition =
      requestedDisposition === 'inline' && INLINE_SAFE_MIMES.has(doc.mime_type)
        ? 'inline'
        : 'attachment';

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': doc.mime_type || 'application/octet-stream',
        'Content-Disposition': `${disposition}; filename="${downloadName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
