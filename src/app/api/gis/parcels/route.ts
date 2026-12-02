import { NextRequest, NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';

interface PolygonGeometry {
  type: 'Polygon';
  coordinates: number[][][];
}

interface MultiPolygonGeometry {
  type: 'MultiPolygon';
  coordinates: number[][][][];
}

type ParcelPolygonGeometry = PolygonGeometry | MultiPolygonGeometry;

interface BoundsAccumulator {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

function extendBoundsFromGeometry(
  bounds: BoundsAccumulator,
  geometry: ParcelPolygonGeometry | null | undefined
): void {
  if (!geometry?.coordinates) return;
  const rings: number[][][] =
    geometry.type === 'MultiPolygon'
      ? (geometry.coordinates || []).flat()
      : geometry.coordinates || [];
  for (const ring of rings) {
    for (const pt of ring) {
      if (Array.isArray(pt) && pt.length >= 2) {
        bounds.minLng = Math.min(bounds.minLng, pt[0]);
        bounds.minLat = Math.min(bounds.minLat, pt[1]);
        bounds.maxLng = Math.max(bounds.maxLng, pt[0]);
        bounds.maxLat = Math.max(bounds.maxLat, pt[1]);
      }
    }
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireAuth();
    const sp = request.nextUrl.searchParams;
    const projectId = (sp.get('projectId') || '').trim();
    const search = (sp.get('search') || '').trim();
    const statusRaw = sp.getAll('status');
    const statuses = statusRaw
      .flatMap((s) => s.split(','))
      .map((s) => s.trim())
      .filter(Boolean);

    const pool = getPool();
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (projectId && projectId !== 'all') {
      params.push(projectId);
      const idx = params.length;
      conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
    }

    if (statuses.length > 0) {
      params.push(statuses);
      conditions.push(`pc.status = ANY($${params.length}::text[])`);
    }

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      conditions.push(
        `(pc.owner_name ILIKE $${idx} OR pc.code ILIKE $${idx} OR pc.survey_number ILIKE $${idx} OR pc.locality ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const corridorParams: unknown[] = [];
    const corridorWhere =
      projectId && projectId !== 'all'
        ? (() => {
            corridorParams.push(projectId);
            return 'WHERE (pr.id::text = $1 OR pr.slug_id = $1 OR pr.code = $1)';
          })()
        : '';

    const [parcelsRes, projectsRes, corridorsRes] = await Promise.all([
      pool.query<{
        id: string;
        code: string;
        slug_id: string | null;
        project_id: string;
        project_slug_id: string | null;
        project_name: string;
        locality: string;
        survey_number: string;
        land_type: string;
        area_acres: string;
        gis_calculated_acres: string | null;
        status: string;
        owner_name: string;
        kyc_verified: boolean;
        centroid_lng: number;
        centroid_lat: number;
        boundary_geojson: ParcelPolygonGeometry;
        gis_code: string | null;
        plot_no: string | null;
        overlap_fraction: string | null;
        full_plot_acres: string | null;
        owners_json: unknown[];
      }>(
        `SELECT
          pc.id, pc.code, pc.slug_id, pc.project_id,
          pr.slug_id AS project_slug_id, pr.name AS project_name,
          pc.locality, pc.survey_number, pc.land_type,
          pc.area_acres::text, pc.gis_calculated_acres::text,
          pc.status, pc.owner_name, pc.kyc_verified,
          pc.centroid_lng, pc.centroid_lat, pc.boundary_geojson,
          pc.gis_code, pc.plot_no, pc.overlap_fraction::text,
          pc.full_plot_acres::text, pc.owners_json
        FROM parcels pc
        INNER JOIN projects pr ON pr.id = pc.project_id
        ${whereClause}
        ORDER BY pc.code ASC`,
        params
      ),
      pool.query<{ id: string; code: string; slug_id: string | null; name: string }>(
        'SELECT id, code, slug_id, name FROM projects ORDER BY created_at ASC'
      ),
      pool.query<{
        id: string;
        project_id: string;
        project_code: string;
        project_name: string;
        document_id: string;
        document_name: string;
        run_id: string | null;
        corridor_geojson: ParcelPolygonGeometry;
        corridor_acres: string;
        matched_parcels_count: number;
        matched_owners_count: number;
        created_at: string;
      }>(
        `SELECT
          ac.id, ac.project_id, pr.code AS project_code, pr.name AS project_name,
          ac.document_id, d.name AS document_name, ac.run_id, ac.corridor_geojson,
          ac.corridor_acres::text, ac.matched_parcels_count, ac.matched_owners_count,
          ac.created_at::text
        FROM acquisition_corridors ac
        INNER JOIN projects pr ON pr.id = ac.project_id
        INNER JOIN documents d ON d.id = ac.document_id
        ${corridorWhere}
        ORDER BY ac.created_at DESC`,
        corridorParams
      ),
    ]);

    const boundsAcc: BoundsAccumulator = {
      minLng: Infinity,
      minLat: Infinity,
      maxLng: -Infinity,
      maxLat: -Infinity,
    };

    const features = parcelsRes.rows.map((r) => {
      extendBoundsFromGeometry(boundsAcc, r.boundary_geojson);

      return {
        type: 'Feature' as const,
        id: r.id,
        properties: {
          id: r.id,
          code: r.code,
          identifier: r.code,
          ownerName: r.owner_name,
          status: r.status,
          area: Number(r.area_acres).toFixed(2),
          areaAcres: Number(r.area_acres),
          gisCalculatedAcres: r.gis_calculated_acres ? Number(r.gis_calculated_acres) : null,
          surveyNumber: r.survey_number,
          landType: r.land_type,
          locality: r.locality,
          kycVerified: r.kyc_verified,
          projectId: r.project_id,
          projectSlugId: r.project_slug_id,
          projectName: r.project_name,
          centroid: [r.centroid_lng, r.centroid_lat],
          gisCode: r.gis_code,
          plotNo: r.plot_no,
          overlapFraction: r.overlap_fraction ? Number(r.overlap_fraction) : 1,
          fullPlotAcres: r.full_plot_acres ? Number(r.full_plot_acres) : null,
          ownersJson: Array.isArray(r.owners_json) ? r.owners_json : [],
        },
        geometry: r.boundary_geojson,
      };
    });

    const corridorFeatures = corridorsRes.rows.map((c) => {
      extendBoundsFromGeometry(boundsAcc, c.corridor_geojson);
      return {
        type: 'Feature' as const,
        id: c.id,
        properties: {
          id: c.id,
          projectId: c.project_id,
          projectCode: c.project_code,
          projectName: c.project_name,
          documentId: c.document_id,
          documentName: c.document_name,
          runId: c.run_id,
          corridorAcres: Number(c.corridor_acres),
          matchedParcelsCount: c.matched_parcels_count,
          matchedOwnersCount: c.matched_owners_count,
          createdAt: c.created_at,
        },
        geometry: c.corridor_geojson,
      };
    });

    const bounds =
      Number.isFinite(boundsAcc.minLng) && Number.isFinite(boundsAcc.maxLng)
        ? ([boundsAcc.minLng, boundsAcc.minLat, boundsAcc.maxLng, boundsAcc.maxLat] as [
            number,
            number,
            number,
            number,
          ])
        : null;

    return NextResponse.json({
      type: 'FeatureCollection',
      features,
      corridors: {
        type: 'FeatureCollection',
        features: corridorFeatures,
      },
      meta: {
        count: features.length,
        corridorsCount: corridorFeatures.length,
        bounds,
        projects: projectsRes.rows.map((p) => ({
          id: p.id,
          code: p.code,
          slugId: p.slug_id,
          name: p.name,
        })),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
