import { NextResponse } from 'next/server';
import { getPool } from '@/db';
import { requireAuth } from '@/lib/server/auth';
import { handleApiError } from '@/lib/server/http';

export async function GET() {
  try {
    await requireAuth();
    const pool = getPool();

    const [
      projectSummaryRes,
      projectDetailsRes,
      parcelStatsRes,
      parcelDetailsRes,
      familyDetailsRes,
      compStatsRes,
      compDetailsRes,
      statusRes,
      monthlyRes,
      findingsRes,
      auditRes,
    ] = await Promise.all([
      pool.query<{
        total_projects: string;
        active_projects: string;
        total_land_area: string;
        acquired_area: string;
        total_families_target: string;
        total_budget: string;
        budget_spent: string;
      }>(`
        SELECT
          COUNT(*)::text AS total_projects,
          COUNT(*) FILTER (WHERE status IN ('active', 'in-progress', 'approved'))::text AS active_projects,
          COALESCE(SUM(total_area_acres), 0)::text AS total_land_area,
          COALESCE(SUM(acquired_area_acres), 0)::text AS acquired_area,
          COALESCE(SUM(total_families_target), 0)::text AS total_families_target,
          COALESCE(SUM(budget_inr), 0)::text AS total_budget,
          COALESCE(SUM(budget_spent_inr), 0)::text AS budget_spent
        FROM projects
      `),
      pool.query<{
        id: string;
        code: string;
        slug_id: string | null;
        name: string;
        status: string;
        total_area_acres: string;
        acquired_area_acres: string;
      }>(`
        SELECT id, code, slug_id, name, status, total_area_acres::text, acquired_area_acres::text
        FROM projects
        ORDER BY created_at ASC
        LIMIT 6
      `),
      pool.query<{
        total_parcels: string;
        acquired_parcels_area: string;
      }>(`
        SELECT
          COUNT(*)::text AS total_parcels,
          COALESCE(SUM(area_acres) FILTER (WHERE status IN ('acquired', 'compensated', 'possession', 'closed')), 0)::text AS acquired_parcels_area
        FROM parcels
      `),
      pool.query<{
        code: string;
        area_acres: string;
        state: string;
        status: string;
      }>(`
        SELECT p.code, p.area_acres::text, pr.state, p.status
        FROM parcels p
        INNER JOIN projects pr ON pr.id = p.project_id
        ORDER BY p.area_acres DESC
        LIMIT 6
      `),
      pool.query<{
        code: string;
        head_of_family: string;
        address: string;
        compensation_status: string;
      }>(`
        SELECT code, head_of_family, address, compensation_status
        FROM affected_families
        ORDER BY created_at DESC
        LIMIT 6
      `),
      pool.query<{
        total_assessed: string;
        total_disbursed: string;
      }>(`
        SELECT
          COALESCE(SUM(assessed_amount_inr), 0)::text AS total_assessed,
          COALESCE(SUM(disbursed_amount_inr), 0)::text AS total_disbursed
        FROM compensations
      `),
      pool.query<{
        code: string;
        assessed_amount_inr: string;
        owner_name: string;
        status: string;
        assessed_at: string | null;
      }>(`
        SELECT code, assessed_amount_inr::text, owner_name, status, assessed_at::text
        FROM compensations
        ORDER BY COALESCE(disbursed_at, assessed_at, created_at) DESC
        LIMIT 6
      `),
      pool.query<{ bucket: string; count: string }>(`
        SELECT
          CASE
            WHEN status IN ('draft', 'under-review') THEN 'Planning'
            WHEN status IN ('active', 'in-progress', 'approved') THEN 'Acquisition'
            ELSE 'Completed'
          END AS bucket,
          COUNT(*)::text AS count
        FROM projects
        GROUP BY bucket
      `),
      pool.query<{ month_label: string; month_num: number; acquired: string }>(`
        SELECT
          TO_CHAR(date_trunc('month', created_at), 'Mon') AS month_label,
          EXTRACT(MONTH FROM date_trunc('month', created_at))::int AS month_num,
          COALESCE(SUM(area_acres), 0)::text AS acquired
        FROM parcels
        WHERE status IN ('acquired', 'compensated', 'possession', 'closed')
        GROUP BY date_trunc('month', created_at)
        ORDER BY date_trunc('month', created_at) ASC
      `),
      pool.query<{
        id: string;
        code: string;
        title: string;
        severity: string;
        description: string;
        recommendation: string;
        evidence: Record<string, unknown>;
        project_id: string;
        project_name: string;
        doc_code: string;
        doc_name: string;
        parcel_code: string | null;
      }>(`
        SELECT
          f.id, f.code, f.title, f.severity, f.description, f.recommendation, f.evidence,
          f.project_id, pr.name AS project_name,
          d.code AS doc_code, d.name AS doc_name,
          pc.code AS parcel_code
        FROM ai_findings f
        INNER JOIN projects pr ON pr.id = f.project_id
        INNER JOIN documents d ON d.id = f.document_id
        LEFT JOIN parcels pc ON pc.id = f.parcel_id
        WHERE f.status = 'open'
        ORDER BY
          CASE f.severity
            WHEN 'critical' THEN 1
            WHEN 'high' THEN 2
            WHEN 'medium' THEN 3
            ELSE 4
          END,
          f.created_at DESC
        LIMIT 6
      `),
      pool.query<{
        id: string;
        action: string;
        module: string;
        user_name: string;
        details: string;
        created_at: string;
      }>(`
        SELECT id, action, module, user_name, details, created_at::text
        FROM audit_logs
        ORDER BY created_at DESC
        LIMIT 6
      `),
    ]);

    const ps = projectSummaryRes.rows[0];
    const comp = compStatsRes.rows[0];
    const totalProjects = Number(ps.total_projects);
    const activeProjects = Number(ps.active_projects);
    const acquiredArea = Number(ps.acquired_area);
    const totalFamiliesTarget = Number(ps.total_families_target);
    const totalBudgetCrores = Number((Number(ps.total_budget) / 1e7).toFixed(1));
    const totalAssessedInr = Number(comp.total_assessed);
    const totalDisbursedInr = Number(comp.total_disbursed);

    const statusBuckets: Record<string, number> = {
      Planning: 0,
      Acquisition: 0,
      Completed: 0,
    };
    for (const row of statusRes.rows) {
      statusBuckets[row.bucket] = Number(row.count);
    }

    const statusData = [
      { name: 'Planning', value: statusBuckets.Planning, color: '#FB6B3C' },
      { name: 'Acquisition', value: statusBuckets.Acquisition, color: '#ABFF02' },
      { name: 'Completed', value: statusBuckets.Completed, color: '#5DFBC1' },
    ];

    const monthlyProgress =
      monthlyRes.rows.length > 0
        ? monthlyRes.rows.map((r) => ({
            name: r.month_label,
            acquired: Number(Number(r.acquired).toFixed(1)),
          }))
        : [{ name: 'Current', acquired: Number(Number(parcelStatsRes.rows[0].acquired_parcels_area).toFixed(1)) }];

    return NextResponse.json({
      summary: {
        totalProjects,
        activeProjects,
        totalLandArea: Number(ps.total_land_area),
        acquiredArea,
        totalFamilies: totalFamiliesTarget,
        totalBudgetCrores,
        totalCompensationAssessed: totalAssessedInr,
        totalCompensationDisbursed: totalDisbursedInr,
        parcelsManaged: Number(parcelStatsRes.rows[0].total_parcels),
        openAiFindings: findingsRes.rows.length,
      },
      kpis: [
        {
          key: 'projects',
          label: 'Total Projects',
          value: totalProjects,
          trend: `${activeProjects} active`,
          color: '#ABFF02',
          details: projectDetailsRes.rows.map((p) => {
            const total = Number(p.total_area_acres);
            const acq = Number(p.acquired_area_acres);
            const pct = total > 0 ? `${Math.round((acq / total) * 100)}%` : '0%';
            return {
              id: p.code,
              name: p.name,
              status: p.status.replace('-', ' '),
              progress: pct,
            };
          }),
        },
        {
          key: 'land',
          label: 'Land Acquired',
          value: Math.round(acquiredArea * 10) / 10,
          unit: 'Acres',
          trend: `${Math.round((acquiredArea / Math.max(1, Number(ps.total_land_area))) * 100)}%`,
          color: '#5DFBC1',
          details: parcelDetailsRes.rows.map((pc) => ({
            id: pc.code,
            area: `${Number(pc.area_acres).toFixed(1)} Acres`,
            region: pc.state,
            status: pc.status,
          })),
        },
        {
          key: 'families',
          label: 'Families Affected',
          value: totalFamiliesTarget,
          trend: `${familyDetailsRes.rows.length} profiled`,
          color: '#FB6B3C',
          details: familyDetailsRes.rows.map((f) => ({
            id: f.code,
            name: f.head_of_family,
            location: f.address,
            compensation: f.compensation_status,
          })),
        },
        {
          key: 'compensation',
          label: 'Total Outlay',
          value: totalBudgetCrores,
          unit: 'Cr',
          trend: `${totalAssessedInr > 0 ? Math.round((totalDisbursedInr / totalAssessedInr) * 100) : 0}% paid`,
          color: '#ABFF02',
          details: compDetailsRes.rows.map((c) => ({
            id: c.code,
            amount: `₹${(Number(c.assessed_amount_inr) / 100000).toFixed(2)} L`,
            beneficiary: c.owner_name,
            date: c.assessed_at ? c.assessed_at.slice(0, 10) : '—',
          })),
        },
      ],
      statusData,
      monthlyProgress,
      discrepancies: findingsRes.rows.map((f) => ({
        id: f.id,
        code: f.code,
        projectId: f.project_id,
        project: f.project_name,
        issue: f.title,
        severity: f.severity.charAt(0).toUpperCase() + f.severity.slice(1),
        description: f.description,
        recommendation: f.recommendation,
        docRef: f.doc_code,
        docName: f.doc_name,
        gisRef: f.parcel_code || String((f.evidence as { field?: unknown }).field || 'Registry'),
        evidence: f.evidence,
      })),
      recentActivity: auditRes.rows.map((a) => ({
        id: a.id,
        action: a.action.replace(/_/g, ' '),
        module: a.module,
        user: a.user_name,
        details: a.details,
        timestamp: a.created_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
