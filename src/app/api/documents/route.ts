import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { requireAuth, getRequestMeta } from '@/lib/server/auth';
import { writeAuditLog } from '@/lib/server/audit';
import { queueAiRunForDocument } from '@/lib/server/ai-client';
import { handleApiError } from '@/lib/server/http';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_TYPES,
  queryDocuments,
  resolveValidatedUploadFile,
  storeDocumentVersionObject,
  UploadValidationError,
} from '@/lib/server/documents';

const uploadFieldsSchema = z.object({
  projectId: z.string().min(1),
  parcelId: z.string().trim().optional(),
  type: z.enum(DOCUMENT_TYPES).default('other'),
  category: z.enum(DOCUMENT_CATEGORIES).default('legal'),
  name: z.string().trim().min(1).max(200).optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const category = (sp.get('category') || '').trim();
    const type = (sp.get('type') || '').trim();
    const aiStatus = (sp.get('aiStatus') || '').trim();
    const status = (sp.get('status') || '').trim();
    const search = (sp.get('search') || '').trim();

    const pool = getPool();
    const [documents, projectsRes, parcelsRes] = await Promise.all([
      queryDocuments({ projectId, category, type, aiStatus, status, search }),
      pool.query<{ id: string; code: string; slug_id: string | null; name: string }>(
        'SELECT id, code, slug_id, name FROM projects ORDER BY created_at ASC'
      ),
      pool.query<{ id: string; code: string; project_id: string; owner_name: string }>(
        'SELECT id, code, project_id, owner_name FROM parcels ORDER BY code ASC'
      ),
    ]);

    return NextResponse.json({
      documents,
      aggregates: {
        totalCount: documents.length,
        verifiedCount: documents.filter((d) => d.aiStatus === 'verified').length,
        flaggedCount: documents.filter((d) => d.aiStatus === 'flagged').length,
        pendingCount: documents.filter((d) => d.aiStatus === 'pending' || d.aiStatus === 'queued').length,
      },
      projects: projectsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        slugId: p.slug_id,
        name: p.name,
      })),
      parcels: parcelsRes.rows.map((p) => ({
        id: p.id,
        code: p.code,
        projectId: p.project_id,
        ownerName: p.owner_name,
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

    const parsedFields = uploadFieldsSchema.parse({
      projectId: String(formData.get('projectId') || ''),
      parcelId: formData.get('parcelId') ? String(formData.get('parcelId')) : undefined,
      type: String(formData.get('type') || 'other'),
      category: String(formData.get('category') || 'legal'),
      name: formData.get('name') ? String(formData.get('name')) : undefined,
    });

    const pool = getPool();
    const projRes = await pool.query<{ id: string; code: string; name: string }>(
      'SELECT id, code, name FROM projects WHERE id::text = $1 OR slug_id = $1 OR code = $1 LIMIT 1',
      [parsedFields.projectId]
    );
    const project = projRes.rows[0];
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }

    let resolvedParcelId: string | null = null;
    if (parsedFields.parcelId) {
      const parcelRes = await pool.query<{ id: string }>(
        'SELECT id FROM parcels WHERE id::text = $1 OR slug_id = $1 OR code = $1 LIMIT 1',
        [parsedFields.parcelId]
      );
      if (!parcelRes.rows[0]) {
        return NextResponse.json({ error: 'Associated parcel not found.' }, { status: 404 });
      }
      resolvedParcelId = parcelRes.rows[0].id;
    }

    const docId = crypto.randomUUID();
    const docCode = `DOC-${String(Date.now()).slice(-4)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const displayName = parsedFields.name || validatedFile.safeName;
    const buffer = Buffer.from(await fileEntry.arrayBuffer());

    const stored = await storeDocumentVersionObject({
      projectId: project.id,
      documentId: docId,
      versionNumber: 1,
      safeName: validatedFile.safeName,
      mimeType: validatedFile.mimeType,
      buffer,
    });

    const autoRunAiRaw = formData.get('autoRunAi');
    const autoRunAi = autoRunAiRaw === null ? true : String(autoRunAiRaw).toLowerCase() !== 'false';

    const client = await pool.connect();
    let committed = false;
    try {
      await client.query('BEGIN');

      await client.query(
        `INSERT INTO documents (
          id, code, project_id, parcel_id, name, type, category,
          mime_type, size_bytes, storage_key, checksum_sha256,
          status, ai_status, current_version, uploaded_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active','pending',1,$12)`,
        [
          docId,
          docCode,
          project.id,
          resolvedParcelId,
          displayName,
          parsedFields.type,
          parsedFields.category,
          validatedFile.mimeType,
          stored.sizeBytes,
          stored.key,
          stored.checksumSha256,
          auth.user.id,
        ]
      );

      await client.query(
        `INSERT INTO document_versions (
          document_id, version_number, storage_key, size_bytes,
          checksum_sha256, changes_summary, uploaded_by
        )
        VALUES ($1, 1, $2, $3, $4, 'Initial upload', $5)`,
        [docId, stored.key, stored.sizeBytes, stored.checksumSha256, auth.user.id]
      );

      await writeAuditLog(
        {
          action: 'UPLOAD_DOCUMENT',
          module: 'documents',
          severity: 'info',
          entity: 'Document',
          entityId: docCode,
          userId: auth.user.id,
          userName: auth.user.name,
          userRole: auth.user.role,
          details: `Uploaded ${displayName} (${validatedFile.mimeType}, ${stored.sizeBytes} bytes) to ${project.name}`,
          ipAddress: meta.ipAddress,
        },
        client
      );

      await client.query('COMMIT');
      committed = true;
    } catch (innerErr) {
      if (!committed) {
        await client.query('ROLLBACK');
      }
      throw innerErr;
    } finally {
      client.release();
    }

    let aiRun: { id: string; code: string; status: 'queued' | 'unavailable'; error?: string } | null = null;
    if (autoRunAi) {
      try {
        const queued = await queueAiRunForDocument({
          document: {
            id: docId,
            code: docCode,
            project_id: project.id,
            parcel_id: resolvedParcelId,
            name: displayName,
            type: parsedFields.type,
            mime_type: validatedFile.mimeType,
            storage_key: stored.key,
            checksum_sha256: stored.checksumSha256,
            current_version: 1,
            ai_status: 'pending',
          },
          actor: { id: auth.user.id, name: auth.user.name, role: auth.user.role },
          ipAddress: meta.ipAddress,
          action: 'AUTO_TRIGGER_AI_ON_UPLOAD',
        });
        aiRun = queued.dispatched
          ? { id: queued.runId, code: queued.runCode, status: 'queued' }
          : { id: queued.runId, code: queued.runCode, status: 'unavailable', error: queued.error };
      } catch (aiErr) {
        aiRun = {
          id: '',
          code: '',
          status: 'unavailable',
          error: aiErr instanceof Error ? aiErr.message : 'Unable to auto-queue AI audit.',
        };
      }
    }

    return NextResponse.json(
      {
        ok: true,
        document: {
          id: docId,
          code: docCode,
          name: displayName,
          projectId: project.id,
          projectName: project.name,
          parcelId: resolvedParcelId,
          type: parsedFields.type,
          category: parsedFields.category,
          mimeType: validatedFile.mimeType,
          size: stored.sizeBytes,
          checksumSha256: stored.checksumSha256,
          versionsCount: 1,
          aiStatus: aiRun?.status === 'queued' ? 'queued' : 'pending',
        },
        aiRun,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
