import { getPool } from '@/db';

export interface CompensationDto {
  id: string;
  code: string;
  slugId: string | null;
  parcelId: string;
  parcelCode: string;
  plotNo: string | null;
  parcelSlugId: string | null;
  surveyNumber: string;
  rrCode: string | null;
  projectId: string;
  projectCode: string;
  projectName: string;
  ownerName: string;
  ownerAadharMasked: string | null;
  bankName: string | null;
  accountNumberMasked: string | null;
  ifscCode: string | null;
  baseLandValue: number;
  solatiumAmount: number;
  structuresValue: number;
  assessedAmount: number;
  disbursedAmount: number;
  status: string;
  paymentMethod: string;
  utrNumber: string | null;
  assessedAt: string;
  approvedByName: string | null;
  approvedAt: string | null;
  disbursedAt: string | null;
  slaDueAt: string | null;
}

export async function queryCompensations(filters: {
  projectId?: string;
  status?: string;
  search?: string;
}): Promise<CompensationDto[]> {
  const pool = getPool();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.projectId && filters.projectId !== 'all') {
    params.push(filters.projectId);
    const idx = params.length;
    conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
  }
  if (filters.status && filters.status !== 'all') {
    params.push(filters.status);
    conditions.push(`c.status = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(c.owner_name ILIKE $${idx} OR c.code ILIKE $${idx} OR pc.code ILIKE $${idx} OR pc.survey_number ILIKE $${idx} OR pr.name ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await pool.query<{
    id: string;
    code: string;
    slug_id: string | null;
    parcel_id: string;
    parcel_code: string;
    plot_no: string | null;
    parcel_slug_id: string | null;
    survey_number: string;
    rr_code: string | null;
    project_id: string;
    project_code: string;
    project_name: string;
    owner_name: string;
    owner_aadhar_masked: string | null;
    bank_name: string | null;
    account_number_masked: string | null;
    ifsc_code: string | null;
    base_land_value_inr: string;
    solatium_amount_inr: string;
    structures_value_inr: string;
    assessed_amount_inr: string;
    disbursed_amount_inr: string;
    status: string;
    payment_method: string;
    utr_number: string | null;
    assessed_at: string | null;
    approved_by_name: string | null;
    approved_at: string | null;
    disbursed_at: string | null;
    sla_due_at: string | null;
    created_at: string;
  }>(
    `SELECT
      c.id, c.code, c.slug_id, c.parcel_id,
      pc.code AS parcel_code, pc.plot_no, pc.slug_id AS parcel_slug_id, pc.survey_number,
      rrl.code AS rr_code,
      c.project_id, pr.code AS project_code, pr.name AS project_name,
      c.owner_name, c.owner_aadhar_masked, c.bank_name,
      c.account_number_masked, c.ifsc_code,
      c.base_land_value_inr::text, c.solatium_amount_inr::text,
      c.structures_value_inr::text, c.assessed_amount_inr::text,
      c.disbursed_amount_inr::text, c.status, c.payment_method, c.utr_number,
      c.assessed_at::text, approver.name AS approved_by_name,
      c.approved_at::text, c.disbursed_at::text, c.sla_due_at::text,
      c.created_at::text
    FROM compensations c
    INNER JOIN parcels pc ON pc.id = c.parcel_id
    INNER JOIN projects pr ON pr.id = c.project_id
    LEFT JOIN LATERAL (
      SELECT rr.code
      FROM affected_families af
      INNER JOIN rr_records rr ON rr.family_id = af.id
      WHERE af.parcel_id = pc.id
      ORDER BY rr.created_at DESC
      LIMIT 1
    ) rrl ON true
    LEFT JOIN users approver ON approver.id = c.approved_by
    ${whereClause}
    ORDER BY pr.name ASC, c.created_at DESC, c.code ASC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    slugId: r.slug_id,
    parcelId: r.parcel_id,
    parcelCode: r.parcel_code,
    plotNo: r.plot_no,
    parcelSlugId: r.parcel_slug_id,
    surveyNumber: r.survey_number,
    rrCode: r.rr_code,
    projectId: r.project_id,
    projectCode: r.project_code,
    projectName: r.project_name,
    ownerName: r.owner_name,
    ownerAadharMasked: r.owner_aadhar_masked,
    bankName: r.bank_name,
    accountNumberMasked: r.account_number_masked,
    ifscCode: r.ifsc_code,
    baseLandValue: Number(r.base_land_value_inr),
    solatiumAmount: Number(r.solatium_amount_inr),
    structuresValue: Number(r.structures_value_inr),
    assessedAmount: Number(r.assessed_amount_inr),
    disbursedAmount: Number(r.disbursed_amount_inr),
    status: r.status,
    paymentMethod: r.payment_method,
    utrNumber: r.utr_number,
    assessedAt: r.assessed_at ?? r.created_at,
    approvedByName: r.approved_by_name,
    approvedAt: r.approved_at,
    disbursedAt: r.disbursed_at,
    slaDueAt: r.sla_due_at,
  }));
}

export interface FamilyMemberDto {
  id: string;
  name: string;
  relation: string;
  age: number | null;
  occupationSkill: string | null;
}

export interface AffectedFamilyDto {
  id: string;
  code: string;
  slugId: string | null;
  projectId: string;
  projectCode: string;
  projectName: string;
  parcelId: string | null;
  parcelCode: string | null;
  plotNo: string | null;
  surveyNumber: string | null;
  headOfFamily: string;
  members: number;
  address: string;
  rrStatus: string;
  compensationStatus: string;
  housingPlotAllocation: string | null;
  skillProgramEnrolled: string | null;
  familyMembers: FamilyMemberDto[];
  createdAt: string;
}

export async function queryFamilies(filters: {
  projectId?: string;
  rrStatus?: string;
  search?: string;
}): Promise<AffectedFamilyDto[]> {
  const pool = getPool();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.projectId && filters.projectId !== 'all') {
    params.push(filters.projectId);
    const idx = params.length;
    conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
  }
  if (filters.rrStatus && filters.rrStatus !== 'all') {
    params.push(filters.rrStatus);
    conditions.push(`f.rr_status = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(f.head_of_family ILIKE $${idx} OR f.code ILIKE $${idx} OR f.address ILIKE $${idx} OR COALESCE(pc.code, '') ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await pool.query<{
    id: string;
    code: string;
    slug_id: string | null;
    project_id: string;
    project_code: string;
    project_name: string;
    parcel_id: string | null;
    parcel_code: string | null;
    plot_no: string | null;
    survey_number: string | null;
    head_of_family: string;
    members_count: number;
    address: string;
    rr_status: string;
    compensation_status: string;
    housing_plot_allocation: string | null;
    skill_program_enrolled: string | null;
    family_members: FamilyMemberDto[];
    created_at: string;
  }>(
    `SELECT
      f.id, f.code, f.slug_id, f.project_id,
      pr.code AS project_code, pr.name AS project_name,
      f.parcel_id, pc.code AS parcel_code, pc.plot_no, pc.survey_number,
      f.head_of_family, f.members_count, f.address,
      f.rr_status, f.compensation_status,
      f.housing_plot_allocation, f.skill_program_enrolled,
      f.created_at::text,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', fm.id,
              'name', fm.name,
              'relation', fm.relation,
              'age', fm.age,
              'occupationSkill', fm.occupation_skill
            )
            ORDER BY fm.age DESC, fm.name ASC
          )
          FROM family_members fm
          WHERE fm.family_id = f.id
        ),
        '[]'::json
      ) AS family_members
    FROM affected_families f
    INNER JOIN projects pr ON pr.id = f.project_id
    LEFT JOIN parcels pc ON pc.id = f.parcel_id
    ${whereClause}
    ORDER BY pr.name ASC, pc.plot_no ASC NULLS LAST, f.code ASC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    slugId: r.slug_id,
    projectId: r.project_id,
    projectCode: r.project_code,
    projectName: r.project_name,
    parcelId: r.parcel_id,
    parcelCode: r.parcel_code,
    plotNo: r.plot_no,
    surveyNumber: r.survey_number,
    headOfFamily: r.head_of_family,
    members: Number(r.members_count),
    address: r.address,
    rrStatus: r.rr_status,
    compensationStatus: r.compensation_status,
    housingPlotAllocation: r.housing_plot_allocation,
    skillProgramEnrolled: r.skill_program_enrolled,
    familyMembers: Array.isArray(r.family_members) ? r.family_members : [],
    createdAt: r.created_at,
  }));
}

export interface RRRecordDto {
  id: string;
  code: string;
  slugId: string | null;
  familyId: string;
  familyCode: string;
  headOfFamily: string;
  parcelId: string | null;
  parcelCode: string | null;
  plotNo: string | null;
  surveyNumber: string | null;
  parcelOwnerName: string | null;
  projectId: string;
  projectCode: string;
  projectName: string;
  type: 'resettlement' | 'rehabilitation';
  description: string;
  status: string;
  benefits: string[];
  startDate: string;
  completionDate: string | null;
}

export async function queryRRRecords(filters: {
  projectId?: string;
  type?: string;
  status?: string;
  search?: string;
}): Promise<RRRecordDto[]> {
  const pool = getPool();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.projectId && filters.projectId !== 'all') {
    params.push(filters.projectId);
    const idx = params.length;
    conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
  }
  if (filters.type && filters.type !== 'all') {
    params.push(filters.type);
    conditions.push(`rr.type = $${params.length}`);
  }
  if (filters.status && filters.status !== 'all') {
    params.push(filters.status);
    conditions.push(`rr.status = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(f.head_of_family ILIKE $${idx} OR f.code ILIKE $${idx} OR rr.code ILIKE $${idx} OR rr.description ILIKE $${idx} OR COALESCE(pc.code, '') ILIKE $${idx} OR COALESCE(pc.plot_no, '') ILIKE $${idx} OR COALESCE(pc.survey_number, '') ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await pool.query<{
    id: string;
    code: string;
    slug_id: string | null;
    family_id: string;
    family_code: string;
    head_of_family: string;
    parcel_id: string | null;
    parcel_code: string | null;
    plot_no: string | null;
    survey_number: string | null;
    parcel_owner_name: string | null;
    project_id: string;
    project_code: string;
    project_name: string;
    type: 'resettlement' | 'rehabilitation';
    description: string;
    status: string;
    benefits: string[];
    start_date: string;
    completion_date: string | null;
  }>(
    `SELECT
      rr.id, rr.code, rr.slug_id, rr.family_id,
      f.code AS family_code, f.head_of_family,
      f.parcel_id, pc.code AS parcel_code, pc.plot_no, pc.survey_number, pc.owner_name AS parcel_owner_name,
      rr.project_id, pr.code AS project_code, pr.name AS project_name,
      rr.type, rr.description, rr.status, rr.benefits,
      rr.start_date::text, rr.completion_date::text
    FROM rr_records rr
    INNER JOIN affected_families f ON f.id = rr.family_id
    INNER JOIN projects pr ON pr.id = rr.project_id
    LEFT JOIN parcels pc ON pc.id = f.parcel_id
    ${whereClause}
    ORDER BY pr.name ASC, rr.start_date DESC, rr.code ASC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    slugId: r.slug_id,
    familyId: r.family_id,
    familyCode: r.family_code,
    headOfFamily: r.head_of_family,
    parcelId: r.parcel_id,
    parcelCode: r.parcel_code,
    plotNo: r.plot_no,
    surveyNumber: r.survey_number,
    parcelOwnerName: r.parcel_owner_name,
    projectId: r.project_id,
    projectCode: r.project_code,
    projectName: r.project_name,
    type: r.type,
    description: r.description,
    status: r.status,
    benefits: Array.isArray(r.benefits) ? r.benefits : [],
    startDate: r.start_date,
    completionDate: r.completion_date,
  }));
}

export interface PossessionDto {
  id: string;
  code: string;
  slugId: string | null;
  parcelId: string;
  parcelCode: string;
  plotNo: string | null;
  surveyNumber: string;
  locality: string;
  areaAcres: number;
  ownerName: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  state: string;
  district: string;
  possessionDate: string;
  authority: string;
  status: string;
  certificateNumber: string | null;
  recordedByName: string | null;
  documents: Array<{ id: string; code: string; name: string; type: string }>;
}

export async function queryPossessions(filters: {
  projectId?: string;
  status?: string;
  search?: string;
}): Promise<PossessionDto[]> {
  const pool = getPool();
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.projectId && filters.projectId !== 'all') {
    params.push(filters.projectId);
    const idx = params.length;
    conditions.push(`(pr.id::text = $${idx} OR pr.slug_id = $${idx} OR pr.code = $${idx})`);
  }
  if (filters.status && filters.status !== 'all') {
    params.push(filters.status);
    conditions.push(`po.status = $${params.length}`);
  }
  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(po.code ILIKE $${idx} OR COALESCE(po.certificate_number, '') ILIKE $${idx} OR po.authority ILIKE $${idx} OR pc.code ILIKE $${idx} OR pc.owner_name ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await pool.query<{
    id: string;
    code: string;
    slug_id: string | null;
    parcel_id: string;
    parcel_code: string;
    plot_no: string | null;
    survey_number: string;
    locality: string;
    area_acres: string;
    owner_name: string;
    project_id: string;
    project_code: string;
    project_name: string;
    state: string;
    district: string;
    possession_date: string;
    authority: string;
    status: string;
    certificate_number: string | null;
    recorded_by_name: string | null;
    docs: Array<{ id: string; code: string; name: string; type: string }>;
  }>(
    `SELECT
      po.id, po.code, po.slug_id, po.parcel_id,
      pc.code AS parcel_code, pc.plot_no, pc.survey_number, pc.locality,
      pc.area_acres::text, pc.owner_name,
      po.project_id, pr.code AS project_code, pr.name AS project_name,
      pr.state, pr.district,
      po.possession_date::text, po.authority, po.status,
      po.certificate_number, u.name AS recorded_by_name,
      COALESCE(
        (
          SELECT json_agg(json_build_object('id', d.id, 'code', d.code, 'name', d.name, 'type', d.type))
          FROM documents d
          WHERE d.id = ANY(po.document_ids)
        ),
        '[]'::json
      ) AS docs
    FROM possessions po
    INNER JOIN parcels pc ON pc.id = po.parcel_id
    INNER JOIN projects pr ON pr.id = po.project_id
    LEFT JOIN users u ON u.id = po.recorded_by
    ${whereClause}
    ORDER BY pr.name ASC, po.possession_date DESC, po.code ASC`,
    params
  );

  return res.rows.map((r) => ({
    id: r.id,
    code: r.code,
    slugId: r.slug_id,
    parcelId: r.parcel_id,
    parcelCode: r.parcel_code,
    plotNo: r.plot_no,
    surveyNumber: r.survey_number,
    locality: r.locality,
    areaAcres: Number(r.area_acres),
    ownerName: r.owner_name,
    projectId: r.project_id,
    projectCode: r.project_code,
    projectName: r.project_name,
    state: r.state,
    district: r.district,
    possessionDate: r.possession_date,
    authority: r.authority,
    status: r.status,
    certificateNumber: r.certificate_number,
    recordedByName: r.recorded_by_name,
    documents: Array.isArray(r.docs) ? r.docs : [],
  }));
}
