import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { getPool, closeDb } from './index';
import { seedParcelGeoJSON } from './seed-parcel-geojson';
import { uploadBufferToS3 } from '../lib/server/storage';

// Deterministic UUIDs so re-seeding is 100% idempotent
const IDS = {
  orgs: {
    morth: '10000000-0000-4000-8000-000000000001',
    udaipur: '10000000-0000-4000-8000-000000000002',
    nhai: '10000000-0000-4000-8000-000000000003',
    hmrl: '10000000-0000-4000-8000-000000000004',
    gidc: '10000000-0000-4000-8000-000000000005',
    pmc: '10000000-0000-4000-8000-000000000006',
    dfccil: '10000000-0000-4000-8000-000000000007',
  },
  users: {
    rajesh: '20000000-0000-4000-8000-000000000001',
    amit: '20000000-0000-4000-8000-000000000002',
    ritik: '20000000-0000-4000-8000-000000000004',
    priya: '20000000-0000-4000-8000-000000000005',
    admin: '20000000-0000-4000-8000-000000000006',
  },
  projects: {
    prj01: '30000000-0000-4000-8000-000000000001',
    prj02: '30000000-0000-4000-8000-000000000002',
    prj03: '30000000-0000-4000-8000-000000000003',
    prj04: '30000000-0000-4000-8000-000000000004',
    prj05: '30000000-0000-4000-8000-000000000005',
  },
  proposals: {
    prop01: '40000000-0000-4000-8000-000000000001',
    prop02: '40000000-0000-4000-8000-000000000002',
    prop03: '40000000-0000-4000-8000-000000000003',
    prop04: '40000000-0000-4000-8000-000000000004',
  },
  docs: {
    doc01: '70000000-0000-4000-8000-000000000001',
    doc02: '70000000-0000-4000-8000-000000000002',
    doc03: '70000000-0000-4000-8000-000000000003',
    doc04: '70000000-0000-4000-8000-000000000004',
    doc05: '70000000-0000-4000-8000-000000000005',
  },
  aiRuns: {
    run01: '80000000-0000-4000-8000-000000000001',
  },
};

function makeUuid(prefixHex: string, index: number): string {
  return `${prefixHex}-0000-4000-8000-${String(index).padStart(12, '0')}`;
}

function makeRectPolygon(
  lng: number,
  lat: number,
  dLng = 0.0022,
  dLat = 0.0018
): { type: 'Polygon'; coordinates: number[][][] } {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [lng, lat],
        [lng + dLng, lat],
        [lng + dLng, lat + dLat],
        [lng, lat + dLat],
        [lng, lat],
      ],
    ],
  };
}

function ensureSamplePdfsExist(): string {
  const docsDir = path.join(process.cwd(), 'seed-assets', 'documents');
  const expectedFiles = [
    'NH48_Phase1_Acquisition_Proposal.pdf',
    'Survey_Report_Bhuwana.pdf',
    'FormC_Consent_P442.pdf',
    'Compensation_Award_PCL001.pdf',
    'Possession_Certificate_PCL007.pdf',
  ];

  const missing = expectedFiles.some((f) => !fs.existsSync(path.join(docsDir, f)));
  if (missing) {
    console.log('Generating sample PDF documents...');
    execFileSync('uv', ['run', '--with', 'reportlab', 'python3', 'scripts/generate_sample_docs.py'], {
      stdio: 'inherit',
    });
  }
  return docsDir;
}

function computeAuditHash(prevHash: string | null, payload: Record<string, unknown>): string {
  return crypto
    .createHash('sha256')
    .update(`${prevHash ?? 'GENESIS'}|${JSON.stringify(payload)}`)
    .digest('hex');
}

async function seed() {
  const docsDir = ensureSamplePdfsExist();

  // Upload sample PDFs to RustFS/S3 before opening the DB transaction
  const docTemplates = [
    {
      id: IDS.docs.doc01,
      code: 'DOC-001',
      slugId: 'doc_01',
      projectId: IDS.projects.prj01,
      parcelCode: null as string | null,
      filename: 'NH48_Phase1_Acquisition_Proposal.pdf',
      type: 'land_acquisition_proposal',
      category: 'legal',
      aiStatus: 'flagged',
      uploadedBy: IDS.users.amit,
      uploadedAt: '2026-01-20T10:00:00Z',
    },
    {
      id: IDS.docs.doc02,
      code: 'DOC-002',
      slugId: 'doc_02',
      projectId: IDS.projects.prj01,
      parcelCode: 'PCL-001',
      filename: 'Survey_Report_Bhuwana.pdf',
      type: 'survey_report',
      category: 'technical',
      aiStatus: 'pending',
      uploadedBy: IDS.users.rajesh,
      uploadedAt: '2026-02-15T14:20:00Z',
    },
    {
      id: IDS.docs.doc03,
      code: 'DOC-003',
      slugId: 'doc_03',
      projectId: IDS.projects.prj01,
      parcelCode: 'PCL-001',
      filename: 'Compensation_Award_PCL001.pdf',
      type: 'compensation_document',
      category: 'financial',
      aiStatus: 'verified',
      uploadedBy: IDS.users.rajesh,
      uploadedAt: '2026-05-15T10:00:00Z',
    },
    {
      id: IDS.docs.doc04,
      code: 'DOC-004',
      slugId: 'doc_04',
      projectId: IDS.projects.prj01,
      parcelCode: 'PCL-007',
      filename: 'Possession_Certificate_PCL007.pdf',
      type: 'possession_document',
      category: 'legal',
      aiStatus: 'verified',
      uploadedBy: IDS.users.rajesh,
      uploadedAt: '2026-03-10T11:00:00Z',
    },
    {
      id: IDS.docs.doc05,
      code: 'DOC-005',
      slugId: 'doc_05',
      projectId: IDS.projects.prj02,
      parcelCode: 'P-442',
      filename: 'FormC_Consent_P442.pdf',
      type: 'approval_document',
      category: 'legal',
      aiStatus: 'pending',
      uploadedBy: IDS.users.priya,
      uploadedAt: '2026-09-12T09:00:00Z',
    },
  ];

  const docSeed = await Promise.all(
    docTemplates.map(async (d) => {
      const fileBuffer = fs.readFileSync(path.join(docsDir, d.filename));
      const storageKey = `projects/${d.projectId}/documents/${d.id}/v1_${d.filename}`;
      const uploaded = await uploadBufferToS3({
        key: storageKey,
        body: fileBuffer,
        contentType: 'application/pdf',
      });
      return { ...d, uploaded };
    })
  );

  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Organizations
    const orgSeed = [
      { id: IDS.orgs.morth, code: 'ORG-MORTH', slugId: 'org_morth', name: 'Ministry of Road Transport & Highways', type: 'ministry', state: 'Delhi', district: 'New Delhi' },
      { id: IDS.orgs.udaipur, code: 'ORG-UDR-COLL', slugId: 'org_01', name: 'District Collectorate, Udaipur', type: 'district', state: 'Rajasthan', district: 'Udaipur' },
      { id: IDS.orgs.nhai, code: 'ORG-NHAI', slugId: 'org_nhai', name: 'National Highways Authority of India', type: 'agency', state: 'Rajasthan', district: 'Udaipur' },
      { id: IDS.orgs.hmrl, code: 'ORG-HMRL', slugId: 'org_hmrl', name: 'Hyderabad Metro Rail Limited', type: 'agency', state: 'Telangana', district: 'Hyderabad' },
      { id: IDS.orgs.gidc, code: 'ORG-GIDC', slugId: 'org_gidc', name: 'Gujarat Industrial Development Corporation', type: 'agency', state: 'Gujarat', district: 'Ahmedabad' },
      { id: IDS.orgs.pmc, code: 'ORG-PMC', slugId: 'org_pmc', name: 'Pune Municipal Corporation', type: 'agency', state: 'Maharashtra', district: 'Pune' },
      { id: IDS.orgs.dfccil, code: 'ORG-DFCCIL', slugId: 'org_dfccil', name: 'Dedicated Freight Corridor Corporation', type: 'agency', state: 'Uttar Pradesh', district: 'Kanpur' },
    ];

    for (const org of orgSeed) {
      await client.query(
        `INSERT INTO organizations (id, code, slug_id, name, type, state, district)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, type = EXCLUDED.type, state = EXCLUDED.state, district = EXCLUDED.district`,
        [org.id, org.code, org.slugId, org.name, org.type, org.state, org.district]
      );
    }

    // 2. Users (covers all 5 RBAC roles)
    const userSeed = [
      { id: IDS.users.rajesh, code: 'USR-001', slugId: 'usr_01', name: 'Rajesh Sharma', email: 'hunterdata7@gmail.com', role: 'district_authority', orgId: IDS.orgs.udaipur },
      { id: IDS.users.amit, code: 'USR-002', slugId: 'usr_02', name: 'Amit Singh', email: 'minerop2929@gmail.com', role: 'implementing_agency', orgId: IDS.orgs.nhai },
      { id: IDS.users.ritik, code: 'USR-004', slugId: 'usr_04', name: 'Ritik Kumar', email: 'yashyt20201@gmail.com', role: 'central_ministry', orgId: IDS.orgs.morth },
      { id: IDS.users.priya, code: 'USR-005', slugId: 'usr_05', name: 'Priya Menon', email: 'yashop2929@gmail.com', role: 'state_government', orgId: IDS.orgs.hmrl },
      { id: IDS.users.admin, code: 'USR-ADMIN', slugId: 'usr_admin', name: 'State Admin', email: 'yashjee2003@gmail.com', role: 'admin', orgId: IDS.orgs.morth },
    ];

    for (const u of userSeed) {
      await client.query(
        `INSERT INTO users (id, code, slug_id, name, email, role, organization_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, role = EXCLUDED.role, organization_id = EXCLUDED.organization_id`,
        [u.id, u.code, u.slugId, u.name, u.email, u.role, u.orgId]
      );
    }

    // 3. Projects
    const projectSeed = [
      {
        id: IDS.projects.prj01,
        code: 'PRJ-NH48-001',
        slugId: 'prj_01',
        name: 'NH-48 Highway Expansion',
        description: 'Widening of NH-48 from 4 lanes to 6 lanes passing through Udaipur district to create a 6-lane economic corridor.',
        state: 'Rajasthan',
        district: 'Udaipur',
        status: 'active',
        totalArea: 842.6,
        acquiredArea: 320.5,
        totalParcels: 145,
        totalFamilies: 210,
        budget: 450000000,
        budgetSpent: 125000000,
        orgId: IDS.orgs.nhai,
        startDate: '2026-01-15',
        estCompletion: '2026-12-30',
      },
      {
        id: IDS.projects.prj02,
        code: 'PRJ-METRO-002',
        slugId: 'prj_02',
        name: 'Metro Rail Phase III',
        description: 'Extension of blue line metro corridor across Hyderabad urban transit nodes.',
        state: 'Telangana',
        district: 'Hyderabad',
        status: 'in-progress',
        totalArea: 320.0,
        acquiredArea: 280.0,
        totalParcels: 85,
        totalFamilies: 120,
        budget: 850000000,
        budgetSpent: 640000000,
        orgId: IDS.orgs.hmrl,
        startDate: '2026-02-10',
        estCompletion: '2027-03-31',
      },
      {
        id: IDS.projects.prj03,
        code: 'PRJ-IND-003',
        slugId: 'prj_03',
        name: 'Industrial Corridor',
        description: 'Development of new manufacturing and logistics zone in Ahmedabad district.',
        state: 'Gujarat',
        district: 'Ahmedabad',
        status: 'under-review',
        totalArea: 1500.0,
        acquiredArea: 0.0,
        totalParcels: 350,
        totalFamilies: 420,
        budget: 620000000,
        budgetSpent: 0,
        orgId: IDS.orgs.gidc,
        startDate: '2026-07-05',
        estCompletion: '2028-06-30',
      },
      {
        id: IDS.projects.prj04,
        code: 'PRJ-SMART-004',
        slugId: 'prj_04',
        name: 'Smart City Infrastructure',
        description: 'Water treatment plants and trunk distribution networks across Pune periphery.',
        state: 'Maharashtra',
        district: 'Pune',
        status: 'approved',
        totalArea: 450.0,
        acquiredArea: 50.0,
        totalParcels: 90,
        totalFamilies: 105,
        budget: 120000000,
        budgetSpent: 28000000,
        orgId: IDS.orgs.pmc,
        startDate: '2026-04-12',
        estCompletion: '2027-09-15',
      },
      {
        id: IDS.projects.prj05,
        code: 'PRJ-DFC-005',
        slugId: 'prj_05',
        name: 'Railway Freight Corridor',
        description: 'Eastern dedicated freight corridor expansion passing through Kanpur district.',
        state: 'Uttar Pradesh',
        district: 'Kanpur',
        status: 'draft',
        totalArea: 2100.0,
        acquiredArea: 0.0,
        totalParcels: 580,
        totalFamilies: 800,
        budget: 980000000,
        budgetSpent: 0,
        orgId: IDS.orgs.dfccil,
        startDate: '2026-08-25',
        estCompletion: '2029-01-31',
      },
    ];

    for (const p of projectSeed) {
      await client.query(
        `INSERT INTO projects (
          id, code, slug_id, name, description, state, district, status,
          total_area_acres, acquired_area_acres, total_parcels_target, total_families_target,
          budget_inr, budget_spent_inr, organization_id, start_date, estimated_completion
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          status = EXCLUDED.status,
          total_area_acres = EXCLUDED.total_area_acres,
          acquired_area_acres = EXCLUDED.acquired_area_acres,
          budget_inr = EXCLUDED.budget_inr,
          budget_spent_inr = EXCLUDED.budget_spent_inr`,
        [
          p.id, p.code, p.slugId, p.name, p.description, p.state, p.district, p.status,
          p.totalArea, p.acquiredArea, p.totalParcels, p.totalFamilies,
          p.budget, p.budgetSpent, p.orgId, p.startDate, p.estCompletion,
        ]
      );
    }

    // 4. Proposals
    const proposalSeed = [
      {
        id: IDS.proposals.prop01,
        code: 'PROP-NH48-001',
        slugId: 'prop_01',
        projectId: IDS.projects.prj01,
        title: 'Initial Land Acquisition Proposal',
        description: 'Proposal for phase 1 land acquisition across Bhuwana, Sukher, and Amberi villages.',
        landReq: 842.6,
        estBudget: 450000000,
        status: 'approved',
        submittedBy: IDS.users.amit,
        submittedAt: '2026-01-20T10:00:00Z',
        verifiedBy: IDS.users.rajesh,
        verifiedAt: '2026-02-02T14:00:00Z',
        approvedBy: IDS.users.admin,
        approvedAt: '2026-02-15T11:00:00Z',
      },
      {
        id: IDS.proposals.prop02,
        code: 'PROP-METRO-002',
        slugId: 'prop_02',
        projectId: IDS.projects.prj02,
        title: 'Blue Line Station Interchange Land Proposal',
        description: 'Urban parcel acquisition for 4 elevated stations and depot approach.',
        landReq: 320.0,
        estBudget: 850000000,
        status: 'approved',
        submittedBy: IDS.users.priya,
        submittedAt: '2026-02-11T09:30:00Z',
        verifiedBy: IDS.users.ritik,
        verifiedAt: '2026-02-20T16:15:00Z',
        approvedBy: IDS.users.admin,
        approvedAt: '2026-03-01T10:00:00Z',
      },
      {
        id: IDS.proposals.prop03,
        code: 'PROP-IND-003',
        slugId: 'prop_03',
        projectId: IDS.projects.prj03,
        title: 'Ahmedabad Industrial Zone Phase I Proposal',
        description: 'Social Impact Assessment and primary land requisition.',
        landReq: 1500.0,
        estBudget: 620000000,
        status: 'under-verification',
        submittedBy: IDS.users.amit,
        submittedAt: '2026-07-05T11:20:00Z',
        verifiedBy: null,
        verifiedAt: null,
        approvedBy: null,
        approvedAt: null,
      },
      {
        id: IDS.proposals.prop04,
        code: 'PROP-DFC-004',
        slugId: 'prop_04',
        projectId: IDS.projects.prj05,
        title: 'Kanpur Freight Yard Spur Proposal',
        description: 'Draft requisition awaiting final revenue survey alignment.',
        landReq: 2100.0,
        estBudget: 980000000,
        status: 'draft',
        submittedBy: IDS.users.ritik,
        submittedAt: null,
        verifiedBy: null,
        verifiedAt: null,
        approvedBy: null,
        approvedAt: null,
      },
    ];

    for (const pr of proposalSeed) {
      await client.query(
        `INSERT INTO proposals (
          id, code, slug_id, project_id, title, description,
          land_requirement_acres, estimated_budget_inr, status,
          submitted_by, submitted_at, verified_by, verified_at, approved_by, approved_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
        ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, title = EXCLUDED.title`,
        [
          pr.id, pr.code, pr.slugId, pr.projectId, pr.title, pr.description,
          pr.landReq, pr.estBudget, pr.status,
          pr.submittedBy, pr.submittedAt, pr.verifiedBy, pr.verifiedAt, pr.approvedBy, pr.approvedAt,
        ]
      );
    }

    // 5. Parcels (32 Udaipur contiguous polygons + 4 Hyderabad Metro parcels)
    // Reconciles Udaipur NH-48 parcels (pcl_001..032)
    const canonicalOverrides: Record<
      number,
      { ownerName: string; status: string; locality: string; landType: string; kycVerified: boolean; area?: number }
    > = {
      1: { ownerName: 'Ramesh Patel', status: 'acquired', locality: 'Village Bhuwana', landType: 'Agricultural', kycVerified: true, area: 4.4 },
      2: { ownerName: 'Suresh Kumar', status: 'compensated', locality: 'Village Bhuwana', landType: 'Agricultural', kycVerified: true, area: 3.8 },
      3: { ownerName: 'Anita Devi', status: 'notified', locality: 'Village Sukher', landType: 'Residential', kycVerified: true, area: 2.1 },
      4: { ownerName: 'Vikram Singh', status: 'verified', locality: 'Village Sukher', landType: 'Commercial', kycVerified: true, area: 7.5 },
      5: { ownerName: 'Govind Ram', status: 'identified', locality: 'Village Amberi', landType: 'Agricultural', kycVerified: false, area: 12.0 },
      6: { ownerName: 'Meena Kumari', status: 'identified', locality: 'Village Amberi', landType: 'Agricultural', kycVerified: false, area: 4.3 },
      7: { ownerName: 'Dinesh Sharma', status: 'possession', locality: 'Village Bhuwana', landType: 'Barren', kycVerified: true, area: 1.5 },
      8: { ownerName: 'Kailash Choudhary', status: 'acquired', locality: 'Village Sukher', landType: 'Agricultural', kycVerified: true, area: 8.9 },
    };

    const parcelIdByCode: Record<string, string> = {};

    const upsertParcel = async (p: {
      id: string;
      code: string;
      slugId: string;
      projectId: string;
      locality: string;
      surveyNumber: string;
      landType: string;
      area: number;
      status: string;
      ownerName: string;
      aadharMasked: string;
      kycVerified: boolean;
      geometryJson: string;
    }) => {
      parcelIdByCode[p.code] = p.id;
      await client.query(
        `INSERT INTO parcels (
          id, code, slug_id, project_id, locality, survey_number, land_type,
          area_acres, status, owner_name, owner_aadhar_masked, kyc_verified,
          boundary_geojson
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb)
        ON CONFLICT (id) DO UPDATE SET
          owner_name = EXCLUDED.owner_name,
          status = EXCLUDED.status,
          area_acres = EXCLUDED.area_acres,
          locality = EXCLUDED.locality,
          land_type = EXCLUDED.land_type,
          kyc_verified = EXCLUDED.kyc_verified,
          boundary_geojson = EXCLUDED.boundary_geojson,
          centroid_lng = NULL,
          centroid_lat = NULL`,
        [
          p.id, p.code, p.slugId, p.projectId, p.locality, p.surveyNumber, p.landType,
          p.area, p.status, p.ownerName, p.aadharMasked, p.kycVerified, p.geometryJson,
        ]
      );
    };

    for (let idx = 0; idx < seedParcelGeoJSON.features.length; idx++) {
      const feat = seedParcelGeoJSON.features[idx];
      const num = idx + 1;
      const props = (feat.properties || {}) as Record<string, string>;
      const override = canonicalOverrides[num];
      const code = props.identifier || `PCL-${String(num).padStart(3, '0')}`;
      const status = override?.status || props.status || 'identified';

      await upsertParcel({
        id: makeUuid('50000000', num),
        code,
        slugId: `pcl_${String(num).padStart(3, '0')}`,
        projectId: IDS.projects.prj01,
        locality: override?.locality || (num % 3 === 0 ? 'Village Amberi' : num % 2 === 0 ? 'Village Sukher' : 'Village Bhuwana'),
        surveyNumber: props.surveyNumber || `SVY-${100 + num}`,
        landType: override?.landType || (num % 5 === 0 ? 'Commercial' : num % 4 === 0 ? 'Residential' : 'Agricultural'),
        area: override?.area ?? Number(props.area || 3.5),
        status,
        ownerName: override?.ownerName || props.ownerName || `Landowner ${num}`,
        aadharMasked: `XXXX-XXXX-${4900 + num}`,
        kycVerified: override?.kycVerified ?? status !== 'identified',
        geometryJson: JSON.stringify(feat.geometry),
      });
    }

    // 4 Hyderabad Metro Rail Phase III parcels (matching projectDetails P-442..P-445)
    const metroParcels = [
      { idx: 33, code: 'P-442', slugId: 'pcl_hyd_442', owner: 'Ramesh Singh', type: 'Agricultural', area: 2.4, status: 'verified', kyc: true, lng: 78.485, lat: 17.384, locality: 'Uppal Corridor' },
      { idx: 34, code: 'P-443', slugId: 'pcl_hyd_443', owner: 'Priya Desai', type: 'Commercial', area: 0.8, status: 'notified', kyc: true, lng: 78.488, lat: 17.385, locality: 'Nagole Junction' },
      { idx: 35, code: 'P-444', slugId: 'pcl_hyd_444', owner: 'Disputed Holding (M. Rao)', type: 'Residential', area: 1.2, status: 'disputed', kyc: false, lng: 78.491, lat: 17.386, locality: 'LB Nagar Stretch' },
      { idx: 36, code: 'P-445', slugId: 'pcl_hyd_445', owner: 'Manoj Kumar', type: 'Agricultural', area: 5.1, status: 'acquired', kyc: true, lng: 78.494, lat: 17.387, locality: 'Hayathnagar Depot' },
    ];

    for (const mp of metroParcels) {
      await upsertParcel({
        id: makeUuid('50000000', mp.idx),
        code: mp.code,
        slugId: mp.slugId,
        projectId: IDS.projects.prj02,
        locality: mp.locality,
        surveyNumber: `SVY-HYD-${400 + mp.idx}`,
        landType: mp.type,
        area: mp.area,
        status: mp.status,
        ownerName: mp.owner,
        aadharMasked: `XXXX-XXXX-${5100 + mp.idx}`,
        kycVerified: mp.kyc,
        geometryJson: JSON.stringify(makeRectPolygon(mp.lng, mp.lat)),
      });
    }

    // 6. Compensations (with LARR 2013 100% Solatium + Bank/UTR details)
    const compSeed = [
      { idx: 1, code: 'COMP-001', slugId: 'comp_01', parcelCode: 'PCL-001', projectId: IDS.projects.prj01, owner: 'Ramesh Patel', assessed: 1500000, disbursed: 1500000, status: 'disbursed', method: 'DBT', utr: 'SBIN4928189392', assessedAt: '2026-04-10T10:00:00Z', approvedAt: '2026-04-22T12:00:00Z', disbursedAt: '2026-05-15T14:30:00Z', bank: 'State Bank of India', acct: '*******8832', ifsc: 'SBIN000123' },
      { idx: 2, code: 'COMP-002', slugId: 'comp_02', parcelCode: 'PCL-002', projectId: IDS.projects.prj01, owner: 'Suresh Kumar', assessed: 1200000, disbursed: 1200000, status: 'disbursed', method: 'DBT', utr: 'SBIN4928191104', assessedAt: '2026-04-12T11:00:00Z', approvedAt: '2026-04-28T10:00:00Z', disbursedAt: '2026-05-20T10:15:00Z', bank: 'Bank of Baroda', acct: '*******4419', ifsc: 'BARB0UDAIPU' },
      { idx: 3, code: 'COMP-003', slugId: 'comp_03', parcelCode: 'PCL-003', projectId: IDS.projects.prj01, owner: 'Anita Devi', assessed: 850000, disbursed: 0, status: 'approved', method: 'DBT', utr: null, assessedAt: '2026-06-05T09:45:00Z', approvedAt: '2026-06-18T11:30:00Z', disbursedAt: null, bank: 'Punjab National Bank', acct: '*******2190', ifsc: 'PUNB014200' },
      { idx: 4, code: 'COMP-004', slugId: 'comp_04', parcelCode: 'PCL-004', projectId: IDS.projects.prj01, owner: 'Vikram Singh', assessed: 3200000, disbursed: 0, status: 'assessed', method: 'RTGS', utr: null, assessedAt: '2026-07-20T14:20:00Z', approvedAt: null, disbursedAt: null, bank: 'ICICI Bank', acct: '*******6712', ifsc: 'ICIC0000182' },
      { idx: 5, code: 'COMP-005', slugId: 'comp_05', parcelCode: 'PCL-008', projectId: IDS.projects.prj01, owner: 'Kailash Choudhary', assessed: 2800000, disbursed: 1400000, status: 'pending', method: 'DBT', utr: 'HDFC8812093310', assessedAt: '2026-05-10T11:30:00Z', approvedAt: null, disbursedAt: null, bank: 'HDFC Bank', acct: '*******9051', ifsc: 'HDFC0000441' },
      { idx: 6, code: 'COMP-006', slugId: 'comp_06', parcelCode: 'PCL-007', projectId: IDS.projects.prj01, owner: 'Dinesh Sharma', assessed: 450000, disbursed: 450000, status: 'disbursed', method: 'DBT', utr: 'SBIN4928002199', assessedAt: '2026-02-05T10:00:00Z', approvedAt: '2026-02-10T10:00:00Z', disbursedAt: '2026-02-14T15:00:00Z', bank: 'State Bank of India', acct: '*******1198', ifsc: 'SBIN000123' },
      { idx: 7, code: 'TXN-8812', slugId: 'comp_07', parcelCode: 'P-445', projectId: IDS.projects.prj02, owner: 'Manoj Kumar', assessed: 4500000, disbursed: 4500000, status: 'disbursed', method: 'DBT', utr: 'SBIN7744100291', assessedAt: '2026-05-01T10:00:00Z', approvedAt: '2026-05-12T10:00:00Z', disbursedAt: '2026-05-25T16:00:00Z', bank: 'State Bank of India', acct: '*******3341', ifsc: 'SBIN0008001' },
      { idx: 8, code: 'TXN-8813', slugId: 'comp_08', parcelCode: 'P-442', projectId: IDS.projects.prj02, owner: 'Ramesh Singh', assessed: 1250000, disbursed: 0, status: 'assessed', method: 'DBT', utr: null, assessedAt: '2026-08-15T10:00:00Z', approvedAt: null, disbursedAt: null, bank: 'Union Bank', acct: '*******5520', ifsc: 'UBIN0530112' },
      { idx: 9, code: 'TXN-8814', slugId: 'comp_09', parcelCode: 'P-444', projectId: IDS.projects.prj02, owner: 'Disputed Holding (M. Rao)', assessed: 890000, disbursed: 0, status: 'disputed', method: 'Cheque', utr: null, assessedAt: '2026-08-20T10:00:00Z', approvedAt: null, disbursedAt: null, bank: 'Canara Bank', acct: '*******7781', ifsc: 'CNRB0001922' },
    ];

    for (const c of compSeed) {
      const id = makeUuid('60000000', c.idx);
      const base = Math.round(c.assessed * 0.4);
      const solatium = Math.round(c.assessed * 0.4);
      const structures = c.assessed - base - solatium;

      await client.query(
        `INSERT INTO compensations (
          id, code, slug_id, parcel_id, project_id, owner_name, owner_aadhar_masked,
          bank_name, account_number_masked, ifsc_code,
          base_land_value_inr, solatium_amount_inr, structures_value_inr,
          assessed_amount_inr, disbursed_amount_inr, status, payment_method, utr_number,
          assessed_at, approved_by, approved_at, disbursed_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
        ON CONFLICT (id) DO UPDATE SET
          assessed_amount_inr = EXCLUDED.assessed_amount_inr,
          disbursed_amount_inr = EXCLUDED.disbursed_amount_inr,
          status = EXCLUDED.status,
          utr_number = EXCLUDED.utr_number`,
        [
          id, c.code, c.slugId, parcelIdByCode[c.parcelCode], c.projectId, c.owner, `XXXX-XXXX-${4920 + c.idx}`,
          c.bank, c.acct, c.ifsc,
          base, solatium, structures,
          c.assessed, c.disbursed, c.status, c.method, c.utr,
          c.assessedAt, c.approvedAt ? IDS.users.ritik : null, c.approvedAt, c.disbursedAt,
        ]
      );
    }

    // 7. Affected Families + Dependents
    const familySeed = [
      { idx: 1, code: 'FAM-001', slugId: 'fam_01', projectId: IDS.projects.prj01, parcelCode: 'PCL-001', head: 'Ramesh Patel', members: 5, address: 'H.No 45, Village Bhuwana, Udaipur', rrStatus: 'rehabilitated', compStatus: 'disbursed', plot: 'Plot 12, Sector-4 Colony', skill: 'ITI Electrical Trade (Son)' },
      { idx: 2, code: 'FAM-002', slugId: 'fam_02', projectId: IDS.projects.prj01, parcelCode: 'PCL-002', head: 'Suresh Kumar', members: 4, address: 'H.No 12, Village Bhuwana, Udaipur', rrStatus: 'resettled', compStatus: 'disbursed', plot: 'Plot 45, Sector-4 Colony', skill: 'Masonry Certification' },
      { idx: 3, code: 'FAM-003', slugId: 'fam_03', projectId: IDS.projects.prj01, parcelCode: 'PCL-003', head: 'Anita Devi', members: 3, address: 'H.No 88, Village Sukher, Udaipur', rrStatus: 'plan-prepared', compStatus: 'approved', plot: 'EWS Flat B-204 (Allotted)', skill: 'Tailoring & MSME Grant' },
      { idx: 4, code: 'FAM-004', slugId: 'fam_04', projectId: IDS.projects.prj01, parcelCode: 'PCL-004', head: 'Vikram Singh', members: 6, address: 'H.No 102, Village Sukher, Udaipur', rrStatus: 'surveyed', compStatus: 'assessed', plot: 'Pending Allotment', skill: 'Pending Assessment' },
      { idx: 5, code: 'FAM-005', slugId: 'fam_05', projectId: IDS.projects.prj01, parcelCode: 'PCL-005', head: 'Govind Ram', members: 7, address: 'H.No 5, Village Amberi, Udaipur', rrStatus: 'identified', compStatus: 'pending', plot: 'Pending Survey', skill: 'Pending Survey' },
      { idx: 6, code: 'FAM-006', slugId: 'fam_06', projectId: IDS.projects.prj01, parcelCode: 'PCL-008', head: 'Kailash Choudhary', members: 4, address: 'H.No 34, Village Sukher, Udaipur', rrStatus: 'in-progress', compStatus: 'pending', plot: 'Plot 19, Sector-4 Colony', skill: 'Agro-Processing Training' },
      { idx: 7, code: 'FAM-007', slugId: 'fam_07', projectId: IDS.projects.prj02, parcelCode: 'P-442', head: 'Ramesh Singh', members: 4, address: 'Plot 18, Uppal East, Hyderabad', rrStatus: 'plan-prepared', compStatus: 'assessed', plot: 'Uppal Transit Housing #14', skill: 'Metro Facility Operations' },
      { idx: 8, code: 'FAM-008', slugId: 'fam_08', projectId: IDS.projects.prj02, parcelCode: 'P-445', head: 'Manoj Kumar', members: 3, address: 'Survey 92, Hayathnagar, Hyderabad', rrStatus: 'completed', compStatus: 'disbursed', plot: 'Hayathnagar Colony #08', skill: 'Completed' },
    ];

    const familyIdBySlug: Record<string, string> = {};
    for (const f of familySeed) {
      const id = makeUuid('65000000', f.idx);
      familyIdBySlug[f.slugId] = id;

      await client.query(
        `INSERT INTO affected_families (
          id, code, slug_id, project_id, parcel_id, head_of_family,
          members_count, address, rr_status, compensation_status,
          housing_plot_allocation, skill_program_enrolled
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (id) DO UPDATE SET
          rr_status = EXCLUDED.rr_status,
          compensation_status = EXCLUDED.compensation_status`,
        [
          id, f.code, f.slugId, f.projectId, parcelIdByCode[f.parcelCode], f.head,
          f.members, f.address, f.rrStatus, f.compStatus, f.plot, f.skill,
        ]
      );

      // Idempotent dependent members refresh
      await client.query('DELETE FROM family_members WHERE family_id = $1', [id]);
      const surname = f.head.split(' ')[1] || 'Kumar';
      const dependents = [
        { name: `Raj Kumari ${surname}`, relation: 'Spouse', age: 42, occ: 'Homemaker' },
        { name: `Ankit ${surname}`, relation: 'Son', age: 21, occ: 'ITI / Undergraduate Student' },
        { name: `Priya ${surname}`, relation: 'Daughter', age: 18, occ: 'High School' },
      ];
      for (const dep of dependents) {
        await client.query(
          `INSERT INTO family_members (family_id, name, relation, age, occupation_skill)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, dep.name, dep.relation, dep.age, dep.occ]
        );
      }
    }

    // 8. R&R Records
    const rrSeed = [
      { idx: 1, code: 'RR-001', slugId: 'rr_01', famSlug: 'fam_01', projectId: IDS.projects.prj01, type: 'rehabilitation', desc: 'Employment provided to one family member in local municipal office.', status: 'rehabilitated', benefits: ['Employment generation', 'Skill training allowance'], start: '2026-05-01T00:00:00Z', done: '2026-06-15T00:00:00Z' },
      { idx: 2, code: 'RR-002', slugId: 'rr_02', famSlug: 'fam_02', projectId: IDS.projects.prj01, type: 'resettlement', desc: 'Allocated plot in new resettlement colony Sector-4.', status: 'resettled', benefits: ['Housing plot (200 sq yards)', 'Construction allowance', 'Shifting allowance'], start: '2026-04-15T00:00:00Z', done: '2026-07-10T00:00:00Z' },
      { idx: 3, code: 'RR-003', slugId: 'rr_03', famSlug: 'fam_03', projectId: IDS.projects.prj01, type: 'resettlement', desc: 'Preparation of housing allocation plan in upcoming EWS society.', status: 'plan-prepared', benefits: ['Housing flat in upcoming EWS society'], start: '2026-08-01T00:00:00Z', done: null },
      { idx: 4, code: 'RR-004', slugId: 'rr_04', famSlug: 'fam_06', projectId: IDS.projects.prj01, type: 'rehabilitation', desc: 'Agro-processing enterprise grant and livelihood transition stipend.', status: 'in-progress', benefits: ['One-time resettlement grant', '12-month subsistence allowance'], start: '2026-07-15T00:00:00Z', done: null },
      { idx: 5, code: 'RR-005', slugId: 'rr_05', famSlug: 'fam_08', projectId: IDS.projects.prj02, type: 'resettlement', desc: 'Completed transit housing transfer in Hayathnagar colony.', status: 'completed', benefits: ['Transit housing unit', 'Shifting allowance'], start: '2026-05-20T00:00:00Z', done: '2026-08-01T00:00:00Z' },
    ];

    for (const rr of rrSeed) {
      const id = makeUuid('68000000', rr.idx);
      await client.query(
        `INSERT INTO rr_records (
          id, code, slug_id, family_id, project_id, type, description,
          status, benefits, start_date, completion_date
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, description = EXCLUDED.description`,
        [
          id, rr.code, rr.slugId, familyIdBySlug[rr.famSlug], rr.projectId,
          rr.type, rr.desc, rr.status, rr.benefits, rr.start, rr.done,
        ]
      );
    }

    // 9. Insert Documents + Versions (already uploaded to RustFS/S3)
    for (const d of docSeed) {
      const { uploaded } = d;

      await client.query(
        `INSERT INTO documents (
          id, code, slug_id, project_id, parcel_id, name, type, category,
          mime_type, size_bytes, storage_key, checksum_sha256, status, ai_status,
          current_version, uploaded_by, uploaded_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'application/pdf',$9,$10,$11,'active',$12,1,$13,$14)
        ON CONFLICT (id) DO UPDATE SET
          size_bytes = EXCLUDED.size_bytes,
          storage_key = EXCLUDED.storage_key,
          checksum_sha256 = EXCLUDED.checksum_sha256,
          ai_status = EXCLUDED.ai_status`,
        [
          d.id, d.code, d.slugId, d.projectId, d.parcelCode ? parcelIdByCode[d.parcelCode] : null,
          d.filename, d.type, d.category, uploaded.sizeBytes, uploaded.key, uploaded.checksumSha256,
          d.aiStatus, d.uploadedBy, d.uploadedAt,
        ]
      );

      await client.query(
        `INSERT INTO document_versions (
          document_id, version_number, storage_key, size_bytes, checksum_sha256, changes_summary, uploaded_by, uploaded_at
        )
        VALUES ($1, 1, $2, $3, $4, 'Initial upload', $5, $6)
        ON CONFLICT (document_id, version_number) DO UPDATE SET
          storage_key = EXCLUDED.storage_key,
          size_bytes = EXCLUDED.size_bytes,
          checksum_sha256 = EXCLUDED.checksum_sha256`,
        [d.id, uploaded.key, uploaded.sizeBytes, uploaded.checksumSha256, d.uploadedBy, d.uploadedAt]
      );
    }

    // 10. Possessions
    const possessionSeed = [
      { idx: 1, code: 'POSS-001', slugId: 'poss_01', parcelCode: 'PCL-007', projectId: IDS.projects.prj01, date: '2026-02-15T10:00:00Z', auth: 'District Collectorate, Udaipur', status: 'recorded', docs: [IDS.docs.doc04], cert: 'POSS-UDR-2026-007' },
      { idx: 2, code: 'POSS-002', slugId: 'poss_02', parcelCode: 'PCL-001', projectId: IDS.projects.prj01, date: '2026-05-20T11:00:00Z', auth: 'NHAI, Regional Office', status: 'taken', docs: [], cert: 'POSS-UDR-2026-001' },
      { idx: 3, code: 'POSS-003', slugId: 'poss_03', parcelCode: 'P-445', projectId: IDS.projects.prj02, date: '2026-06-10T10:30:00Z', auth: 'Hyderabad Metro Rail Limited', status: 'taken', docs: [], cert: 'POSS-HYD-2026-445' },
    ];

    for (const po of possessionSeed) {
      const id = makeUuid('75000000', po.idx);
      await client.query(
        `INSERT INTO possessions (
          id, code, slug_id, parcel_id, project_id, possession_date,
          authority, status, document_ids, certificate_number, recorded_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, document_ids = EXCLUDED.document_ids`,
        [
          id, po.code, po.slugId, parcelIdByCode[po.parcelCode], po.projectId, po.date,
          po.auth, po.status, po.docs, po.cert, IDS.users.rajesh,
        ]
      );
    }

    // 11. Pre-seeded AI Run (`airun_01`) + 9 Steps + 3 Findings
    const extractedFields = {
      projectName: 'NH-48 Highway Expansion',
      district: 'Udaipur',
      state: 'Rajasthan',
      totalAreaRequested: 800,
      estimatedBudgetInr: 450000000,
      referencedAnnexures: ['Annexure-A', 'Annexure-B'],
    };

    await client.query(
      `INSERT INTO ai_runs (
        id, code, slug_id, document_id, document_version, project_id, status, current_step,
        progress, classification, confidence, pages_processed, rules_run, processing_time_ms,
        model_used, extracted_fields, agent_summary, started_at, completed_at
      )
      VALUES (
        $1, 'AIRUN-001', 'airun_01', $2, 1, $3, 'completed', 'review',
        100, 'land_acquisition_proposal', 0.9800, 12, 42, 72000,
        'llama-3.3-70b-versatile', $4::jsonb,
        'Detected 1 area registry mismatch, 1 missing annexure reference, and 1 cost variance anomaly.',
        '2026-01-20T10:05:00Z', '2026-01-20T10:06:12Z'
      )
      ON CONFLICT (id) DO UPDATE SET extracted_fields = EXCLUDED.extracted_fields, status = EXCLUDED.status`,
      [IDS.aiRuns.run01, IDS.docs.doc01, IDS.projects.prj01, JSON.stringify(extractedFields)]
    );

    const stepKeys = [
      'upload', 'parse', 'classify', 'extract', 'self_check',
      'investigate', 'compare', 'findings', 'review',
    ];
    for (let i = 0; i < stepKeys.length; i++) {
      const key = stepKeys[i];
      const status = key === 'review' ? 'running' : 'completed';
      await client.query(
        `INSERT INTO ai_run_steps (run_id, step_order, step_key, status, duration_ms, detail_json, started_at, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, '2026-01-20T10:05:00Z', $7)
         ON CONFLICT (run_id, step_key) DO UPDATE SET status = EXCLUDED.status`,
        [
          IDS.aiRuns.run01, i + 1, key, status,
          key === 'review' ? null : 8000,
          JSON.stringify({ step: key }),
          key === 'review' ? null : '2026-01-20T10:06:12Z',
        ]
      );
    }

    const findingSeed = [
      {
        idx: 1,
        code: 'FND-001',
        slugId: 'fnd_01',
        type: 'database_mismatch',
        severity: 'high',
        title: 'Total Area Discrepancy',
        desc: 'The total area requested in the document (800 acres) does not match the project registry (842.6 acres).',
        evidence: {
          documentName: 'NH48_Phase1_Acquisition_Proposal.pdf',
          page: 3,
          field: 'Total Area Requested',
          value: '800 acres',
          sourceText: '...the total land required for phase 1 of NH-48 widening is estimated at 800 acres...',
          confidence: 0.95,
          comparedValue: '842.6 acres',
          comparedSource: 'Project Registry (DB)',
          targetEntity: 'projects',
          targetEntityId: IDS.projects.prj01,
          targetColumn: 'total_area_acres',
          suggestedOverrideValue: 800,
        },
        rec: 'Verify the total area with the implementing agency and update the registry if the document is correct.',
        status: 'open',
        resolvedBy: null,
        resolvedAt: null,
        resNote: null,
      },
      {
        idx: 2,
        code: 'FND-002',
        slugId: 'fnd_02',
        type: 'missing_information',
        severity: 'medium',
        title: 'Missing Survey Map Annexure',
        desc: 'The document references Annexure-B (Survey Map) but it is not found in the uploaded file.',
        evidence: {
          documentName: 'NH48_Phase1_Acquisition_Proposal.pdf',
          page: 12,
          field: 'Annexures',
          value: 'Missing',
          sourceText: '...detailed parcel boundaries are provided in Annexure-B attached herewith...',
          confidence: 0.92,
          comparedValue: 'Annexure-B attached',
          comparedSource: 'Proposal Completeness Checklist',
        },
        rec: 'Request the submitter to re-upload the document including all referenced annexures.',
        status: 'open',
        resolvedBy: null,
        resolvedAt: null,
        resNote: null,
      },
      {
        idx: 3,
        code: 'FND-003',
        slugId: 'fnd_03',
        type: 'potential_anomaly',
        severity: 'low',
        title: 'Unusually high compensation estimate',
        desc: 'The estimated compensation per acre is 25% higher than the district average for similar land types.',
        evidence: {
          documentName: 'NH48_Phase1_Acquisition_Proposal.pdf',
          page: 8,
          field: 'Estimated Budget',
          value: '₹45,00,00,000',
          confidence: 0.88,
          comparedValue: '₹36,00,00,000',
          comparedSource: 'Historical District Data',
        },
        rec: 'Review the budget calculations in section 4 for potential errors or justify the premium.',
        status: 'resolved',
        resolvedBy: IDS.users.rajesh,
        resolvedAt: '2026-01-21T09:30:00Z',
        resNote: 'Verified. Higher cost due to significant commercial properties along the existing highway.',
      },
    ];

    for (const fn of findingSeed) {
      const id = makeUuid('85000000', fn.idx);
      await client.query(
        `INSERT INTO ai_findings (
          id, code, slug_id, run_id, project_id, document_id, type, severity,
          title, description, evidence, recommendation, status,
          resolution_action, resolved_by, resolved_at, resolution_note
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, evidence = EXCLUDED.evidence`,
        [
          id, fn.code, fn.slugId, IDS.aiRuns.run01, IDS.projects.prj01, IDS.docs.doc01,
          fn.type, fn.severity, fn.title, fn.desc, JSON.stringify(fn.evidence), fn.rec,
          fn.status, fn.status === 'resolved' ? 'accept_system' : null,
          fn.resolvedBy, fn.resolvedAt, fn.resNote,
        ]
      );
    }

    // 12. Notifications
    const notifSeed = [
      { idx: 1, slugId: 'notif_01', userId: IDS.users.rajesh, type: 'action', title: 'AI Findings Require Review', msg: '2 open AI findings generated for NH48_Phase1_Acquisition_Proposal.pdf require your attention.', read: false, url: '/ai-review', createdAt: '2026-01-20T10:06:15Z' },
      { idx: 2, slugId: 'notif_02', userId: IDS.users.rajesh, type: 'info', title: 'Proposal Approved', msg: 'The initial land acquisition proposal for NH-48 Highway Expansion has been approved.', read: true, url: '/projects/prj_01', createdAt: '2026-02-15T11:05:00Z' },
      { idx: 3, slugId: 'notif_03', userId: IDS.users.rajesh, type: 'warning', title: 'Disbursement Delayed', msg: 'Compensation disbursement for PCL-008 is pending past the 30-day SLA.', read: false, url: '/compensation', createdAt: '2026-06-15T09:00:00Z' },
      { idx: 4, slugId: 'notif_04', userId: IDS.users.rajesh, type: 'success', title: 'Possession Taken', msg: 'Possession for parcel PCL-007 has been successfully recorded.', read: true, url: '/possession', createdAt: '2026-03-10T11:15:00Z' },
      { idx: 5, slugId: 'notif_05', userId: IDS.users.ritik, type: 'action', title: 'New Project Proposal', msg: 'A new project proposal "Industrial Corridor" has been submitted for review.', read: false, url: '/projects/prj_03', createdAt: '2026-07-05T11:25:00Z' },
    ];

    for (const n of notifSeed) {
      const id = makeUuid('90000000', n.idx);
      await client.query(
        `INSERT INTO notifications (id, slug_id, user_id, type, title, message, read, action_url, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, message = EXCLUDED.message`,
        [id, n.slugId, n.userId, n.type, n.title, n.msg, n.read, n.url, n.createdAt]
      );
    }

    // 13. Hash-chained Audit Logs
    const auditSeed = [
      { idx: 1, slugId: 'aud_01', action: 'CREATE', module: 'documents', severity: 'info', entity: 'Document', entityId: 'doc_01', userId: IDS.users.amit, userName: 'Amit Singh', userRole: 'implementing_agency', details: 'Uploaded NH48_Phase1_Acquisition_Proposal.pdf', ip: '192.168.1.105', ts: '2026-01-20T10:00:00Z' },
      { idx: 2, slugId: 'aud_02', action: 'AI_ANALYSIS', module: 'ai', severity: 'warning', entity: 'Document', entityId: 'doc_01', userId: null, userName: 'LangGraph AI Agent', userRole: 'system', details: 'Completed AI analysis with 3 findings (1 high, 1 medium, 1 low)', ip: '127.0.0.1', ts: '2026-01-20T10:06:12Z' },
      { idx: 3, slugId: 'aud_03', action: 'RESOLVE_FINDING', module: 'ai', severity: 'info', entity: 'AIFinding', entityId: 'fnd_03', userId: IDS.users.rajesh, userName: 'Rajesh Sharma', userRole: 'district_authority', details: 'Resolved finding: Unusually high compensation estimate', ip: '10.0.0.45', ts: '2026-01-21T09:30:00Z' },
      { idx: 4, slugId: 'aud_04', action: 'APPROVE', module: 'proposals', severity: 'info', entity: 'Proposal', entityId: 'prop_01', userId: IDS.users.admin, userName: 'State Admin', userRole: 'admin', details: 'Approved initial proposal for NH-48 Highway Expansion', ip: '10.0.0.12', ts: '2026-02-15T11:00:00Z' },
      { idx: 5, slugId: 'aud_05', action: 'UPDATE_STATUS', module: 'gis', severity: 'info', entity: 'Parcel', entityId: 'PCL-001', userId: IDS.users.rajesh, userName: 'Rajesh Sharma', userRole: 'district_authority', details: 'Changed parcel PCL-001 status to acquired', ip: '10.0.0.45', ts: '2026-04-10T10:05:00Z' },
      { idx: 6, slugId: 'aud_06', action: 'DISBURSE_COMPENSATION', module: 'compensation', severity: 'info', entity: 'Compensation', entityId: 'COMP-001', userId: IDS.users.ritik, userName: 'Ritik Kumar', userRole: 'central_ministry', details: 'Disbursed ₹15,00,000 via DBT (UTR: SBIN4928189392)', ip: '10.0.0.21', ts: '2026-05-15T14:30:00Z' },
    ];

    let prevHash: string | null = null;
    for (const a of auditSeed) {
      const id = makeUuid('95000000', a.idx);
      const recordHash = computeAuditHash(prevHash, {
        id,
        action: a.action,
        entity: a.entity,
        entityId: a.entityId,
        userName: a.userName,
        details: a.details,
        ts: a.ts,
      });

      await client.query(
        `INSERT INTO audit_logs (
          id, slug_id, action, module, severity, entity, entity_id,
          user_id, user_name, user_role, details, ip_address, prev_hash, record_hash, created_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::inet,$13,$14,$15)
        ON CONFLICT (id) DO UPDATE SET record_hash = EXCLUDED.record_hash, prev_hash = EXCLUDED.prev_hash`,
        [
          id, a.slugId, a.action, a.module, a.severity, a.entity, a.entityId,
          a.userId, a.userName, a.userRole, a.details, a.ip, prevHash, recordHash, a.ts,
        ]
      );
      prevHash = recordHash;
    }

    await client.query('COMMIT');
    console.log('NLAMS database & S3/RustFS seed completed successfully.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await closeDb();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
