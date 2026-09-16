import {
  User,
  Project,
  Parcel,
  Compensation,
  AffectedFamily,
  Document,
  AIRun,
  Notification,
  AuditLog,
  DashboardKPIs,
  RRRecord,
  Possession
} from '@/types';

// User
export const mockUser: User = {
  id: 'usr_01',
  name: 'Rajesh Sharma',
  email: 'rajesh.sharma@rajasthan.gov.in',
  role: 'district_authority',
  organization: {
    id: 'org_01',
    name: 'District Collectorate, Udaipur',
    type: 'district',
    state: 'Rajasthan',
    district: 'Udaipur'
  },
  avatar: 'https://i.pravatar.cc/150?u=rajesh'
};

// Projects
export const mockProjects: Project[] = [
  {
    id: 'prj_01',
    name: 'NH-48 Highway Expansion',
    description: 'Widening of NH-48 from 4 lanes to 6 lanes passing through Udaipur district.',
    state: 'Rajasthan',
    district: 'Udaipur',
    status: 'active',
    totalArea: 842.6,
    acquiredArea: 320.5,
    totalParcels: 145,
    totalFamilies: 210,
    totalCompensation: 450000000, // ₹45 Crores
    createdAt: '2026-01-15T09:00:00Z',
    updatedAt: '2026-09-10T14:30:00Z',
    organization: {
      id: 'org_nhai',
      name: 'National Highways Authority of India',
      type: 'agency'
    },
    proposals: [
      {
        id: 'prop_01',
        projectId: 'prj_01',
        title: 'Initial Land Acquisition Proposal',
        description: 'Proposal for phase 1 land acquisition',
        landRequirement: 842.6,
        status: 'approved',
        submittedBy: 'usr_02',
        submittedAt: '2026-01-20T10:00:00Z',
        approvedBy: 'usr_admin',
        approvedAt: '2026-02-15T11:00:00Z'
      }
    ]
  },
  {
    id: 'prj_02',
    name: 'Metro Rail Phase III',
    description: 'Extension of blue line metro corridor.',
    state: 'Telangana',
    district: 'Hyderabad',
    status: 'in-progress',
    totalArea: 320,
    acquiredArea: 280,
    totalParcels: 85,
    totalFamilies: 120,
    totalCompensation: 850000000,
    createdAt: '2026-02-10T09:00:00Z',
    updatedAt: '2026-08-22T10:15:00Z',
    organization: {
      id: 'org_hmrl',
      name: 'Hyderabad Metro Rail Limited',
      type: 'agency',
      state: 'Telangana'
    },
    proposals: []
  },
  {
    id: 'prj_03',
    name: 'Industrial Corridor',
    description: 'Development of new manufacturing zone.',
    state: 'Gujarat',
    district: 'Ahmedabad',
    status: 'under-review',
    totalArea: 1500,
    acquiredArea: 0,
    totalParcels: 350,
    totalFamilies: 420,
    totalCompensation: 0,
    createdAt: '2026-07-05T11:20:00Z',
    updatedAt: '2026-09-01T09:45:00Z',
    organization: {
      id: 'org_gidc',
      name: 'Gujarat Industrial Development Corporation',
      type: 'agency',
      state: 'Gujarat'
    },
    proposals: []
  },
  {
    id: 'prj_04',
    name: 'Smart City Infrastructure',
    description: 'Water treatment and distribution networks.',
    state: 'Maharashtra',
    district: 'Pune',
    status: 'approved',
    totalArea: 450,
    acquiredArea: 50,
    totalParcels: 90,
    totalFamilies: 105,
    totalCompensation: 120000000,
    createdAt: '2026-04-12T08:30:00Z',
    updatedAt: '2026-08-15T16:20:00Z',
    organization: {
      id: 'org_pmc',
      name: 'Pune Municipal Corporation',
      type: 'agency',
      state: 'Maharashtra'
    },
    proposals: []
  },
  {
    id: 'prj_05',
    name: 'Railway Freight Corridor',
    description: 'Eastern dedicated freight corridor passing through UP.',
    state: 'Uttar Pradesh',
    district: 'Kanpur',
    status: 'draft',
    totalArea: 2100,
    acquiredArea: 0,
    totalParcels: 580,
    totalFamilies: 800,
    totalCompensation: 0,
    createdAt: '2026-08-25T14:10:00Z',
    updatedAt: '2026-09-12T10:05:00Z',
    organization: {
      id: 'org_dfccil',
      name: 'Dedicated Freight Corridor Corporation',
      type: 'agency'
    },
    proposals: []
  }
];

// Parcels
export const mockParcels: Parcel[] = [
  {
    id: 'pcl_01',
    projectId: 'prj_01',
    identifier: 'PCL-001',
    locality: 'Village Bhuwana',
    area: 5.2,
    status: 'acquired',
    ownerName: 'Ramesh Patel',
    coordinates: [73.712, 24.601],
    surveyNumber: 'SVY-101',
    landType: 'Agricultural',
    createdAt: '2026-02-01T10:00:00Z'
  },
  {
    id: 'pcl_02',
    projectId: 'prj_01',
    identifier: 'PCL-002',
    locality: 'Village Bhuwana',
    area: 3.8,
    status: 'compensated',
    ownerName: 'Suresh Kumar',
    coordinates: [73.714, 24.602],
    surveyNumber: 'SVY-102',
    landType: 'Agricultural',
    createdAt: '2026-02-01T10:15:00Z'
  },
  {
    id: 'pcl_03',
    projectId: 'prj_01',
    identifier: 'PCL-003',
    locality: 'Village Sukher',
    area: 2.1,
    status: 'notified',
    ownerName: 'Anita Devi',
    coordinates: [73.716, 24.605],
    surveyNumber: 'SVY-105',
    landType: 'Residential',
    createdAt: '2026-02-05T09:30:00Z'
  },
  {
    id: 'pcl_04',
    projectId: 'prj_01',
    identifier: 'PCL-004',
    locality: 'Village Sukher',
    area: 7.5,
    status: 'verified',
    ownerName: 'Vikram Singh',
    coordinates: [73.718, 24.606],
    surveyNumber: 'SVY-108',
    landType: 'Commercial',
    createdAt: '2026-02-10T11:45:00Z'
  },
  {
    id: 'pcl_05',
    projectId: 'prj_01',
    identifier: 'PCL-005',
    locality: 'Village Amberi',
    area: 12.0,
    status: 'identified',
    ownerName: 'Govind Ram',
    coordinates: [73.720, 24.610],
    surveyNumber: 'SVY-112',
    landType: 'Agricultural',
    createdAt: '2026-03-01T14:20:00Z'
  },
  {
    id: 'pcl_06',
    projectId: 'prj_01',
    identifier: 'PCL-006',
    locality: 'Village Amberi',
    area: 4.3,
    status: 'identified',
    ownerName: 'Meena Kumari',
    coordinates: [73.722, 24.612],
    surveyNumber: 'SVY-115',
    landType: 'Agricultural',
    createdAt: '2026-03-01T15:00:00Z'
  },
  {
    id: 'pcl_07',
    projectId: 'prj_01',
    identifier: 'PCL-007',
    locality: 'Village Bhuwana',
    area: 1.5,
    status: 'possession',
    ownerName: 'Dinesh Sharma',
    coordinates: [73.713, 24.603],
    surveyNumber: 'SVY-103',
    landType: 'Barren',
    createdAt: '2026-02-02T10:10:00Z'
  },
  {
    id: 'pcl_08',
    projectId: 'prj_01',
    identifier: 'PCL-008',
    locality: 'Village Sukher',
    area: 8.9,
    status: 'acquired',
    ownerName: 'Kailash Choudhary',
    coordinates: [73.717, 24.607],
    surveyNumber: 'SVY-109',
    landType: 'Agricultural',
    createdAt: '2026-02-12T09:20:00Z'
  }
];

// Compensations
export const mockCompensations: Compensation[] = [
  {
    id: 'comp_01',
    parcelId: 'pcl_01',
    projectId: 'prj_01',
    ownerName: 'Ramesh Patel',
    assessedAmount: 1500000,
    disbursedAmount: 1500000,
    status: 'disbursed',
    assessedAt: '2026-04-10T10:00:00Z',
    disbursedAt: '2026-05-15T14:30:00Z'
  },
  {
    id: 'comp_02',
    parcelId: 'pcl_02',
    projectId: 'prj_01',
    ownerName: 'Suresh Kumar',
    assessedAmount: 1200000,
    disbursedAmount: 1200000,
    status: 'disbursed',
    assessedAt: '2026-04-12T11:00:00Z',
    disbursedAt: '2026-05-20T10:15:00Z'
  },
  {
    id: 'comp_03',
    parcelId: 'pcl_03',
    projectId: 'prj_01',
    ownerName: 'Anita Devi',
    assessedAmount: 850000,
    disbursedAmount: 0,
    status: 'approved',
    assessedAt: '2026-06-05T09:45:00Z'
  },
  {
    id: 'comp_04',
    parcelId: 'pcl_04',
    projectId: 'prj_01',
    ownerName: 'Vikram Singh',
    assessedAmount: 3200000,
    disbursedAmount: 0,
    status: 'assessed',
    assessedAt: '2026-07-20T14:20:00Z'
  },
  {
    id: 'comp_05',
    parcelId: 'pcl_08',
    projectId: 'prj_01',
    ownerName: 'Kailash Choudhary',
    assessedAmount: 2800000,
    disbursedAmount: 1400000,
    status: 'pending', // partial disbursement might map to pending/disbursed depending on business logic
    assessedAt: '2026-05-10T11:30:00Z'
  }
];

// Affected Families
export const mockFamilies: AffectedFamily[] = [
  {
    id: 'fam_01',
    projectId: 'prj_01',
    headOfFamily: 'Ramesh Patel',
    members: 5,
    address: 'H.No 45, Village Bhuwana, Udaipur',
    rrStatus: 'rehabilitated',
    compensationStatus: 'disbursed',
    parcelId: 'pcl_01'
  },
  {
    id: 'fam_02',
    projectId: 'prj_01',
    headOfFamily: 'Suresh Kumar',
    members: 4,
    address: 'H.No 12, Village Bhuwana, Udaipur',
    rrStatus: 'resettled',
    compensationStatus: 'disbursed',
    parcelId: 'pcl_02'
  },
  {
    id: 'fam_03',
    projectId: 'prj_01',
    headOfFamily: 'Anita Devi',
    members: 3,
    address: 'H.No 88, Village Sukher, Udaipur',
    rrStatus: 'plan-prepared',
    compensationStatus: 'approved',
    parcelId: 'pcl_03'
  },
  {
    id: 'fam_04',
    projectId: 'prj_01',
    headOfFamily: 'Vikram Singh',
    members: 6,
    address: 'H.No 102, Village Sukher, Udaipur',
    rrStatus: 'surveyed',
    compensationStatus: 'assessed',
    parcelId: 'pcl_04'
  },
  {
    id: 'fam_05',
    projectId: 'prj_01',
    headOfFamily: 'Govind Ram',
    members: 7,
    address: 'H.No 5, Village Amberi, Udaipur',
    rrStatus: 'identified',
    compensationStatus: 'pending',
    parcelId: 'pcl_05'
  },
  {
    id: 'fam_06',
    projectId: 'prj_01',
    headOfFamily: 'Kailash Choudhary',
    members: 4,
    address: 'H.No 34, Village Sukher, Udaipur',
    rrStatus: 'in-progress',
    compensationStatus: 'pending',
    parcelId: 'pcl_08'
  }
];

// Documents
export const mockDocuments: Document[] = [
  {
    id: 'doc_01',
    projectId: 'prj_01',
    name: 'NH48_Phase1_Acquisition_Proposal.pdf',
    type: 'land_acquisition_proposal',
    size: 4500000,
    uploadedBy: 'usr_02',
    uploadedAt: '2026-01-20T10:00:00Z',
    status: 'active',
    versions: [
      {
        id: 'v1',
        version: 1,
        uploadedAt: '2026-01-20T10:00:00Z',
        uploadedBy: 'usr_02',
        size: 4500000,
        changes: 'Initial upload'
      }
    ]
  },
  {
    id: 'doc_02',
    projectId: 'prj_01',
    name: 'Survey_Report_Bhuwana.pdf',
    type: 'survey_report',
    size: 2800000,
    uploadedBy: 'usr_03',
    uploadedAt: '2026-02-15T14:20:00Z',
    status: 'active',
    versions: [
      {
        id: 'v1',
        version: 1,
        uploadedAt: '2026-02-15T14:20:00Z',
        uploadedBy: 'usr_03',
        size: 2800000,
        changes: 'Initial upload'
      }
    ]
  },
  {
    id: 'doc_03',
    projectId: 'prj_01',
    name: 'Compensation_Award_PCL01.pdf',
    type: 'compensation_document',
    size: 1200000,
    uploadedBy: 'usr_01',
    uploadedAt: '2026-05-15T10:00:00Z',
    status: 'active',
    versions: [
      {
        id: 'v1',
        version: 1,
        uploadedAt: '2026-05-15T10:00:00Z',
        uploadedBy: 'usr_01',
        size: 1200000,
        changes: 'Initial upload'
      }
    ]
  },
  {
    id: 'doc_04',
    projectId: 'prj_01',
    name: 'Possession_Certificate_PCL07.pdf',
    type: 'possession_document',
    size: 800000,
    uploadedBy: 'usr_01',
    uploadedAt: '2026-03-10T11:00:00Z',
    status: 'active',
    versions: [
      {
        id: 'v1',
        version: 1,
        uploadedAt: '2026-03-10T11:00:00Z',
        uploadedBy: 'usr_01',
        size: 800000,
        changes: 'Initial upload'
      }
    ]
  }
];

// AI Runs
export const mockAIRun: AIRun = {
  id: 'airun_01',
  documentId: 'doc_01',
  status: 'completed',
  startedAt: '2026-01-20T10:05:00Z',
  completedAt: '2026-01-20T10:06:12Z',
  classification: 'land_acquisition_proposal',
  confidence: 0.98,
  extractedFields: {
    projectName: 'NH-48 Highway Expansion',
    district: 'Udaipur',
    state: 'Rajasthan',
    totalAreaRequested: 800
  },
  progress: 100,
  findings: [
    {
      id: 'fnd_01',
      runId: 'airun_01',
      type: 'database_mismatch',
      severity: 'high',
      title: 'Total Area Discrepancy',
      description: 'The total area requested in the document (800 acres) does not match the project registry (842.6 acres).',
      evidence: {
        documentName: 'NH48_Phase1_Acquisition_Proposal.pdf',
        page: 3,
        field: 'Total Area Requested',
        value: '800 acres',
        sourceText: '...the total land required for phase 1 of NH-48 widening is estimated at 800 acres...',
        confidence: 0.95,
        comparedValue: '842.6 acres',
        comparedSource: 'Project Registry (DB)'
      },
      recommendation: 'Verify the total area with the implementing agency and update the registry if the document is correct.',
      status: 'open'
    },
    {
      id: 'fnd_02',
      runId: 'airun_01',
      type: 'missing_information',
      severity: 'medium',
      title: 'Missing Survey Map Annexure',
      description: 'The document references Annexure-B (Survey Map) but it is not found in the uploaded file.',
      evidence: {
        documentName: 'NH48_Phase1_Acquisition_Proposal.pdf',
        page: 12,
        field: 'Annexures',
        value: 'Missing',
        sourceText: '...detailed parcel boundaries are provided in Annexure-B attached herewith...',
        confidence: 0.92
      },
      recommendation: 'Request the submitter to re-upload the document including all referenced annexures.',
      status: 'open'
    },
    {
      id: 'fnd_03',
      runId: 'airun_01',
      type: 'potential_anomaly',
      severity: 'low',
      title: 'Unusually high compensation estimate',
      description: 'The estimated compensation per acre is 25% higher than the district average for similar land types.',
      evidence: {
        documentName: 'NH48_Phase1_Acquisition_Proposal.pdf',
        page: 8,
        field: 'Estimated Budget',
        value: '₹45,00,00,000',
        confidence: 0.88,
        comparedValue: '₹36,00,00,000',
        comparedSource: 'Historical District Data'
      },
      recommendation: 'Review the budget calculations in section 4 for potential errors or justify the premium.',
      status: 'resolved',
      resolvedBy: 'usr_01',
      resolvedAt: '2026-01-21T09:30:00Z',
      resolution: 'Verified. Higher cost due to significant commercial properties along the existing highway.'
    }
  ]
};

// Notifications
export const mockNotifications: Notification[] = [
  {
    id: 'notif_01',
    type: 'action',
    title: 'AI Findings Require Review',
    message: '3 AI findings generated for NH48_Phase1_Acquisition_Proposal.pdf require your attention.',
    read: false,
    createdAt: '2026-01-20T10:06:15Z',
    actionUrl: '/projects/prj_01/documents/doc_01/ai-analysis'
  },
  {
    id: 'notif_02',
    type: 'info',
    title: 'Proposal Approved',
    message: 'The initial land acquisition proposal for NH-48 Highway Expansion has been approved.',
    read: true,
    createdAt: '2026-02-15T11:05:00Z',
    actionUrl: '/projects/prj_01/proposals'
  },
  {
    id: 'notif_03',
    type: 'warning',
    title: 'Disbursement Delayed',
    message: 'Compensation disbursement for PCL-008 is pending past the 30-day SLA.',
    read: false,
    createdAt: '2026-06-15T09:00:00Z',
    actionUrl: '/projects/prj_01/compensations/comp_05'
  },
  {
    id: 'notif_04',
    type: 'success',
    title: 'Possession Taken',
    message: 'Possession for parcel PCL-007 has been successfully recorded.',
    read: true,
    createdAt: '2026-03-10T11:15:00Z',
    actionUrl: '/projects/prj_01/parcels/pcl_07'
  },
  {
    id: 'notif_05',
    type: 'action',
    title: 'New Project Proposal',
    message: 'A new project proposal "Industrial Corridor" has been submitted for review.',
    read: true,
    createdAt: '2026-07-05T11:25:00Z',
    actionUrl: '/projects/prj_03'
  }
];

// Audit Logs
export const mockAuditLogs: AuditLog[] = [
  {
    id: 'aud_01',
    action: 'CREATE',
    entity: 'Document',
    entityId: 'doc_01',
    userId: 'usr_02',
    userName: 'Amit Singh',
    timestamp: '2026-01-20T10:00:00Z',
    details: 'Uploaded NH48_Phase1_Acquisition_Proposal.pdf',
    ipAddress: '192.168.1.105'
  },
  {
    id: 'aud_02',
    action: 'AI_ANALYSIS',
    entity: 'Document',
    entityId: 'doc_01',
    userId: 'system',
    userName: 'System',
    timestamp: '2026-01-20T10:06:12Z',
    details: 'Completed AI analysis with 3 findings',
  },
  {
    id: 'aud_03',
    action: 'RESOLVE_FINDING',
    entity: 'AIFinding',
    entityId: 'fnd_03',
    userId: 'usr_01',
    userName: 'Rajesh Sharma',
    timestamp: '2026-01-21T09:30:00Z',
    details: 'Resolved finding: Unusually high compensation estimate',
    ipAddress: '10.0.0.45'
  },
  {
    id: 'aud_04',
    action: 'APPROVE',
    entity: 'Proposal',
    entityId: 'prop_01',
    userId: 'usr_admin',
    userName: 'State Admin',
    timestamp: '2026-02-15T11:00:00Z',
    details: 'Approved initial proposal for NH-48',
    ipAddress: '10.0.0.12'
  },
  {
    id: 'aud_05',
    action: 'UPDATE_STATUS',
    entity: 'Parcel',
    entityId: 'pcl_01',
    userId: 'usr_01',
    userName: 'Rajesh Sharma',
    timestamp: '2026-04-10T10:05:00Z',
    details: 'Changed status to acquired',
    ipAddress: '10.0.0.45'
  }
];

// Dashboard KPIs
export const mockDashboardKPIs: DashboardKPIs = {
  totalProjects: 124,
  activeProjects: 45,
  totalLandArea: 45200.5,
  acquiredArea: 18450.2,
  totalFamilies: 15420,
  resettledFamilies: 8250,
  totalCompensation: 8500000000,
  disbursedCompensation: 4200000000,
  pendingApprovals: 12,
  aiFindings: 45,
  documentsProcessed: 1250,
  parcelsManaged: 8450
};

// R&R Records
export const mockRRRecords: RRRecord[] = [
  {
    id: 'rr_01',
    familyId: 'fam_01',
    projectId: 'prj_01',
    type: 'rehabilitation',
    description: 'Employment provided to one family member in local municipal office.',
    status: 'rehabilitated',
    startDate: '2026-05-01T00:00:00Z',
    completionDate: '2026-06-15T00:00:00Z',
    benefits: ['Employment generation', 'Skill training allowance']
  },
  {
    id: 'rr_02',
    familyId: 'fam_02',
    projectId: 'prj_01',
    type: 'resettlement',
    description: 'Allocated plot in new resettlement colony Sector-4.',
    status: 'resettled',
    startDate: '2026-04-15T00:00:00Z',
    completionDate: '2026-07-10T00:00:00Z',
    benefits: ['Housing plot (200 sq yards)', 'Construction allowance', 'Shifting allowance']
  },
  {
    id: 'rr_03',
    familyId: 'fam_03',
    projectId: 'prj_01',
    type: 'resettlement',
    description: 'Preparation of housing allocation plan.',
    status: 'plan-prepared',
    startDate: '2026-08-01T00:00:00Z',
    benefits: ['Housing flat in upcoming EWS society']
  }
];

// Possessions
export const mockPossessions: Possession[] = [
  {
    id: 'poss_01',
    parcelId: 'pcl_07',
    projectId: 'prj_01',
    possessionDate: '2026-02-15T10:00:00Z',
    authority: 'District Collectorate, Udaipur',
    status: 'recorded',
    documents: ['doc_04']
  },
  {
    id: 'poss_02',
    parcelId: 'pcl_01',
    projectId: 'prj_01',
    possessionDate: '2026-05-20T11:00:00Z',
    authority: 'NHAI, Regional Office',
    status: 'taken',
    documents: []
  }
];

// GeoJSON for Parcels
export const mockParcelGeoJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        id: 'pcl_01',
        identifier: 'PCL-001',
        ownerName: 'Ramesh Patel',
        status: 'acquired',
        area: 5.2,
        surveyNumber: 'SVY-101'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.711, 24.600],
          [73.713, 24.600],
          [73.713, 24.602],
          [73.711, 24.602],
          [73.711, 24.600]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_02',
        identifier: 'PCL-002',
        ownerName: 'Suresh Kumar',
        status: 'compensated',
        area: 3.8,
        surveyNumber: 'SVY-102'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.713, 24.601],
          [73.715, 24.601],
          [73.715, 24.603],
          [73.713, 24.603],
          [73.713, 24.601]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_03',
        identifier: 'PCL-003',
        ownerName: 'Anita Devi',
        status: 'notified',
        area: 2.1,
        surveyNumber: 'SVY-105'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.715, 24.604],
          [73.717, 24.604],
          [73.717, 24.606],
          [73.715, 24.606],
          [73.715, 24.604]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_04',
        identifier: 'PCL-004',
        ownerName: 'Vikram Singh',
        status: 'verified',
        area: 7.5,
        surveyNumber: 'SVY-108'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.717, 24.605],
          [73.719, 24.605],
          [73.719, 24.607],
          [73.717, 24.607],
          [73.717, 24.605]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_05',
        identifier: 'PCL-005',
        ownerName: 'Govind Ram',
        status: 'identified',
        area: 12.0,
        surveyNumber: 'SVY-112'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.719, 24.609],
          [73.721, 24.609],
          [73.721, 24.611],
          [73.719, 24.611],
          [73.719, 24.609]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_06',
        identifier: 'PCL-006',
        ownerName: 'Meena Kumari',
        status: 'identified',
        area: 4.3,
        surveyNumber: 'SVY-115'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.721, 24.611],
          [73.723, 24.611],
          [73.723, 24.613],
          [73.721, 24.613],
          [73.721, 24.611]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_07',
        identifier: 'PCL-007',
        ownerName: 'Dinesh Sharma',
        status: 'possession',
        area: 1.5,
        surveyNumber: 'SVY-103'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.712, 24.602],
          [73.714, 24.602],
          [73.714, 24.604],
          [73.712, 24.604],
          [73.712, 24.602]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        id: 'pcl_08',
        identifier: 'PCL-008',
        ownerName: 'Kailash Choudhary',
        status: 'acquired',
        area: 8.9,
        surveyNumber: 'SVY-109'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [73.716, 24.606],
          [73.718, 24.606],
          [73.718, 24.608],
          [73.716, 24.608],
          [73.716, 24.606]
        ]]
      }
    }
  ]
};
