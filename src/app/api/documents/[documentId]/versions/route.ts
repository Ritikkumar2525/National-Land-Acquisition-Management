import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';
import {
  resolveValidatedUploadFile,
  storeDocumentVersionObject,
  UploadValidationError,
} from '@/lib/server/documents';

export async function POST(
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
    const meta = getRequestMeta(request);
    const formData = await request.formData();

    const fileEntry = formData.get('file');
    if (!(fileEntry instanceof File)) {
      return NextResponse.json({ error: 'Missing file upload field ("file").' }, { status: 400 });
    }

    let validatedFile: { safeName: string; mimeType: string };
    try {
      validatedFile = resolveValidatedUploadFile(fileEntry);
    } catch (uploadErr) {
      if (uploadErr instanceof UploadValidationError) {
        return NextResponse.json({ error: uploadErr.message }, { status: 400 });
      }
      throw uploadErr;
    }

    const changesSummary =
      String(formData.get('changesSummary') || '').trim() || 'Uploaded revised version';

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const docRes = await client.query<{
        id: string;
        code: string;
        project_id: string;
        name: string;
        current_version: number;
      }>(
        `SELECT id, code, project_id, name, current_version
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

      const nextVersion = doc.current_version + 1;
      const buffer = Buffer.from(await fileEntry.arrayBuffer());
      const stored = await storeDocumentVersionObject({
        projectId: doc.project_id,
        documentId: doc.id,
        versionNumber: nextVersion,
        safeName: validatedFile.safeName,
        mimeType: validatedFile.mimeType,
        buffer,
      });

      await client.query(
        `INSERT INTO document_versions (
          document_id, version_number, storage_key, size_bytes,
          checksum_sha256, changes_summary, uploaded_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          doc.id,
          nextVersion,
          stored.key,
          stored.sizeBytes,
          stored.checksumSha256,
          changesSummary.slice(0, 500),
          auth.user.id,
        ]
      );

      await client.query(
        `UPDATE documents
         SET storage_key = $1,
             size_bytes = $2,
             checksum_sha256 = $3,
             mime_type = $4,
             current_version = $5,
             ai_status = 'pending',
             uploaded_by = $6,
             uploaded_at = now()
         WHERE id = $7`,
        [
          stored.key,
          stored.sizeBytes,
          stored.checksumSha256,
          validatedFile.mimeType,
          nextVersion,
          auth.user.id,
          doc.id,
        ]
      );

      await writeAuditLog(
        {
          action: 'UPLOAD_DOCUMENT_VERSION',
          module: 'documents',
          severity: 'info',
          entity: 'Document',
          entityId: doc.code,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Uploaded v${nextVersion} of ${doc.name} (${changesSummary})`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json(
        {
          ok: true,
          version: nextVersion,
          size: stored.sizeBytes,
          checksumSha256: stored.checksumSha256,
        },
        { status: 201 }
      );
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
