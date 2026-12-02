import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getPool } from '@/db';
import { verifyAiCallbackSignature } from '@/lib/server/ai-client';
import { writeAuditLog } from '@/lib/server/audit';
import { handleApiError } from '@/lib/server/http';

const geoJsonPolygonSchema = z.object({
  type: z.enum(['Polygon', 'MultiPolygon']),
  coordinates: z.any(),
});

const matchedParcelSchema = z.object({
  gisCode: z.string().min(1),
  plotNo: z.string().min(1),
  surveyNumber: z.string().min(1),
  villageName: z.string().default(''),
  tehsilName: z.string().default(''),
  districtName: z.string().default(''),
  landType: z
    .enum(['Agricultural', 'Residential', 'Commercial', 'Industrial', 'Barren', 'Forest'])
    .default('Agricultural'),
  areaAcres: z.coerce.number().positive(),
  fullPlotAcres: z.coerce.number().positive().optional().nullable(),
  overlapFraction: z.coerce.number().min(0).max(1).default(1),
  mapPlotArea: z.any().optional().nullable(),
  rorPlotArea: z.any().optional().nullable(),
  areaMismatch: z.boolean().default(false),
  ownerName: z.string().min(1),
  isInstitutional: z.boolean().default(false),
  owners: z.array(z.any()).default([]),
  familyHeadName: z.string().optional().nullable(),
  familyMembers: z
    .array(
      z.object({
        name: z.string().min(1),
        relation: z.string().min(1),
        occupationSkill: z.string().optional().nullable(),
      })
    )
    .default([]),
  geometryGeojson: geoJsonPolygonSchema,
  fullPlotGeojson: geoJsonPolygonSchema.optional().nullable(),
  centroidLng: z.coerce.number(),
  centroidLat: z.coerce.number(),
});

const corridorSyncSchema = z.object({
  runId: z.string().min(1),
  documentId: z.string().min(1),
  documentName: z.string().min(1).default('Corridor Document'),
  projectId: z.string().min(1),
  corridorGeojson: geoJsonPolygonSchema,
  vertices: z
    .array(
      z.object({
        label: z.string().optional(),
        lon: z.coerce.number(),
        lat: z.coerce.number(),
        page: z.number().nullable().optional(),
      })
    )
    .default([]),
  corridorAcres: z.coerce.number().min(0),
  matchedParcels: z.array(matchedParcelSchema).default([]),
  deduplicatedStakeholders: z
    .array(
      z.object({
        name: z.string(),
        villageName: z.string().default(''),
        plotCount: z.number().int().min(0),
        acquiredAcres: z.coerce.number().min(0),
        plots: z.array(z.string()).default([]),
      })
    )
    .default([]),
});

function buildDeterministicCode(prefix: string, projectCode: string, gisCode: string, plotNo: string): string {
  const projTag = projectCode.replace(/[^A-Z0-9]/gi, '').slice(-6) || 'PRJ';
  const gisTag = gisCode.replace(/[^A-Z0-9]/gi, '').slice(-6) || 'VILL';
  const plotTag = plotNo.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 16) || 'PLOT';
  const digest = crypto
    .createHash('sha1')
    .update(`${gisCode}:${plotNo}`)
    .digest('hex')
    .slice(0, 4)
    .toUpperCase();
  return `${prefix}-${projTag}-${gisTag}-${plotTag}-${digest}`;
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    const sig = request.headers.get('x-service-signature');
    if (!verifyAiCallbackSignature(rawBody, sig)) {
      return NextResponse.json({ error: 'Invalid service signature.' }, { status: 401 });
    }

    const input = corridorSyncSchema.parse(JSON.parse(rawBody.toString('utf-8')));
    const pool = getPool();

    const [projRes, docRes, runRes] = await Promise.all([
      pool.query<{ id: string; code: string; name: string }>(
        'SELECT id, code, name FROM projects WHERE id::text = $1 LIMIT 1',
        [input.projectId]
      ),
      pool.query<{ id: string }>('SELECT id FROM documents WHERE id::text = $1 LIMIT 1', [input.documentId]),
      pool.query<{ id: string }>('SELECT id FROM ai_runs WHERE id::text = $1 LIMIT 1', [input.runId]),
    ]);

    const project = projRes.rows[0];
    if (!project) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404 });
    }
    const document = docRes.rows[0];
    if (!document) {
      return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
    }
    const verifiedRunId = runRes.rows[0]?.id ?? null;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const corridorRes = await client.query<{ id: string }>(
        `INSERT INTO acquisition_corridors (
          project_id, document_id, run_id, corridor_geojson, vertices_json,
          corridor_acres, matched_parcels_count, matched_owners_count, metadata
        )
        VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9::jsonb)
        ON CONFLICT (project_id, document_id) DO UPDATE SET
          run_id = EXCLUDED.run_id,
          corridor_geojson = EXCLUDED.corridor_geojson,
          vertices_json = EXCLUDED.vertices_json,
          corridor_acres = EXCLUDED.corridor_acres,
          matched_parcels_count = EXCLUDED.matched_parcels_count,
          matched_owners_count = EXCLUDED.matched_owners_count,
          metadata = EXCLUDED.metadata,
          updated_at = now()
        RETURNING id`,
        [
          project.id,
          document.id,
          verifiedRunId,
          JSON.stringify(input.corridorGeojson),
          JSON.stringify(input.vertices),
          input.corridorAcres,
          input.matchedParcels.length,
          input.deduplicatedStakeholders.length,
          JSON.stringify({
            documentName: input.documentName,
            syncedAt: new Date().toISOString(),
          }),
        ]
      );

      let parcelsSynced = 0;
      let familiesSynced = 0;
      let membersSynced = 0;

      for (const p of input.matchedParcels) {
        const parcelCode = buildDeterministicCode('PCL', project.code, p.gisCode, p.plotNo);
        const locality = [p.villageName, p.tehsilName, p.districtName].filter(Boolean).join(', ') || 'Recorded Estate';
        const areaAcres = Math.max(0.0001, Number(p.areaAcres));

        const parcelUpsert = await client.query<{ id: string }>(
          `INSERT INTO parcels (
            code, project_id, locality, survey_number, land_type, area_acres,
            status, owner_name, kyc_verified, centroid_lng, centroid_lat,
            boundary_geojson, gis_code, plot_no, overlap_fraction,
            full_plot_acres, full_plot_geojson, owners_json, source_run_id
          )
          VALUES (
            $1, $2, $3, $4, $5, $6,
            'acquired', $7, TRUE, $8, $9,
            $10::jsonb, $11, $12, $13,
            $14, $15::jsonb, $16::jsonb, $17
          )
          ON CONFLICT (project_id, survey_number) DO UPDATE SET
            locality = EXCLUDED.locality,
            land_type = EXCLUDED.land_type,
            area_acres = EXCLUDED.area_acres,
            status = CASE
              WHEN parcels.status IN ('compensated', 'possession', 'closed') THEN parcels.status
              ELSE 'acquired'
            END,
            owner_name = EXCLUDED.owner_name,
            kyc_verified = TRUE,
            centroid_lng = EXCLUDED.centroid_lng,
            centroid_lat = EXCLUDED.centroid_lat,
            boundary_geojson = EXCLUDED.boundary_geojson,
            gis_code = EXCLUDED.gis_code,
            plot_no = EXCLUDED.plot_no,
            overlap_fraction = EXCLUDED.overlap_fraction,
            full_plot_acres = EXCLUDED.full_plot_acres,
            full_plot_geojson = EXCLUDED.full_plot_geojson,
            owners_json = EXCLUDED.owners_json,
            source_run_id = EXCLUDED.source_run_id
          RETURNING id`,
          [
            parcelCode,
            project.id,
            locality,
            p.surveyNumber,
            p.landType,
            areaAcres,
            p.ownerName,
            p.centroidLng,
            p.centroidLat,
            JSON.stringify(p.geometryGeojson),
            p.gisCode,
            p.plotNo,
            p.overlapFraction,
            p.fullPlotAcres ?? null,
            p.fullPlotGeojson ? JSON.stringify(p.fullPlotGeojson) : null,
            JSON.stringify(p.owners),
            verifiedRunId,
          ]
        );
        const parcelId = parcelUpsert.rows[0].id;
        parcelsSynced += 1;

        if (!p.isInstitutional && p.familyMembers.length > 0 && p.familyHeadName) {
          const familyCode = buildDeterministicCode('FAM', project.code, p.gisCode, p.plotNo);
          const sourceKey = `corridor:${p.surveyNumber}`;
          const familyRes = await client.query<{ id: string }>(
            `INSERT INTO affected_families (
              code, project_id, parcel_id, head_of_family, members_count,
              address, rr_status, compensation_status, source_key
            )
            VALUES ($1, $2, $3, $4, $5, $6, 'identified', 'pending', $7)
            ON CONFLICT (project_id, source_key) WHERE source_key IS NOT NULL DO UPDATE SET
              parcel_id = EXCLUDED.parcel_id,
              head_of_family = EXCLUDED.head_of_family,
              members_count = EXCLUDED.members_count,
              address = EXCLUDED.address
            RETURNING id`,
            [
              familyCode,
              project.id,
              parcelId,
              p.familyHeadName,
              p.familyMembers.length,
              locality,
              sourceKey,
            ]
          );
          const familyId = familyRes.rows[0].id;
          familiesSynced += 1;

          await client.query('DELETE FROM family_members WHERE family_id = $1', [familyId]);
          for (const member of p.familyMembers) {
            await client.query(
              `INSERT INTO family_members (family_id, name, relation, age, occupation_skill)
               VALUES ($1, $2, $3, NULL, $4)`,
              [familyId, member.name, member.relation, member.occupationSkill ?? null]
            );
            membersSynced += 1;
          }
        }
      }

      const projUpdateRes = await client.query<{ acquired_area_acres: string }>(
        `UPDATE projects
         SET acquired_area_acres = COALESCE((
           SELECT ROUND(SUM(area_acres)::numeric, 4)
           FROM parcels
           WHERE project_id = $1
             AND status IN ('acquired', 'compensated', 'possession', 'closed')
         ), 0)
         WHERE id = $1
         RETURNING acquired_area_acres::text`,
        [project.id]
      );
      const acquiredAreaAcres = Number(projUpdateRes.rows[0]?.acquired_area_acres ?? 0);

      await client.query(
        `INSERT INTO notifications (target_role, type, title, message, action_url)
         VALUES ('district_authority', 'success', $1, $2, $3)`,
        [
          `Spatial Corridor & ${parcelsSynced} Plot(s) Synced to WebGIS`,
          `${input.documentName}: ${input.corridorAcres.toFixed(2)} acre corridor intersected ${parcelsSynced} cadastral plot(s) and fetched ${input.deduplicatedStakeholders.length} landowner record(s).`,
          `/map?projectId=${project.id}`,
        ]
      );

      await writeAuditLog(
        {
          action: 'AI_CORRIDOR_SYNCED',
          module: 'gis',
          severity: 'info',
          entity: 'Corridor',
          entityId: project.code,
          userId: null,
          userName: 'AI Spatial Pipeline (Shapely)',
          userRole: 'system_ai',
          details: `Synced ${input.corridorAcres.toFixed(4)} ac corridor from ${input.documentName}: ${parcelsSynced} acquired parcel(s), ${familiesSynced} family unit(s), ${membersSynced} recorded holder(s); project acquired area now ${acquiredAreaAcres.toFixed(4)} ac.`,
          metadata: {
            runId: verifiedRunId,
            documentId: document.id,
            corridorId: corridorRes.rows[0].id,
            corridorAcres: input.corridorAcres,
            parcelsSynced,
            familiesSynced,
            membersSynced,
            acquiredAreaAcres,
          },
        },
        client
      );

      await client.query('COMMIT');
      return NextResponse.json({
        ok: true,
        corridorId: corridorRes.rows[0].id,
        parcelsSynced,
        familiesSynced,
        membersSynced,
        acquiredAreaAcres,
      });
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
