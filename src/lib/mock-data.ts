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
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_001",
        "identifier": "PCL-001",
        "ownerName": "Kailash Choudhary",
        "status": "acquired",
        "area": "4.4",
        "surveyNumber": "SVY-101"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.71408177694914,
              24.6055836583077
            ],
            [
              73.71942204619651,
              24.60622743970913
            ],
            [
              73.71799297112507,
              24.60967784485674
            ],
            [
              73.71599354341181,
              24.6071753717038
            ],
            [
              73.71408177694914,
              24.6055836583077
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_002",
        "identifier": "PCL-002",
        "ownerName": "Pooja Tiwari",
        "status": "acquired",
        "area": "2.2",
        "surveyNumber": "SVY-102"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.71942204619651,
              24.60622743970913
            ],
            [
              73.72264460897665,
              24.607149452779396
            ],
            [
              73.72394480077648,
              24.61006476623959
            ],
            [
              73.71799297112507,
              24.60967784485674
            ],
            [
              73.71942204619651,
              24.60622743970913
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_003",
        "identifier": "PCL-003",
        "ownerName": "Meena Kumari",
        "status": "identified",
        "area": "6.8",
        "surveyNumber": "SVY-103"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.72264460897665,
              24.607149452779396
            ],
            [
              73.72750364403159,
              24.608496038487008
            ],
            [
              73.72778811532768,
              24.610334556707777
            ],
            [
              73.72394480077648,
              24.61006476623959
            ],
            [
              73.72264460897665,
              24.607149452779396
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_004",
        "identifier": "PCL-004",
        "ownerName": "Sunita Verma",
        "status": "notified",
        "area": "6.7",
        "surveyNumber": "SVY-104"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.72750364403159,
              24.608496038487008
            ],
            [
              73.73076883137121,
              24.608639471825256
            ],
            [
              73.73161919924239,
              24.61154084162238
            ],
            [
              73.72778811532768,
              24.610334556707777
            ],
            [
              73.72750364403159,
              24.608496038487008
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_005",
        "identifier": "PCL-005",
        "ownerName": "Kailash Choudhary",
        "status": "acquired",
        "area": "9.4",
        "surveyNumber": "SVY-105"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73076883137121,
              24.608639471825256
            ],
            [
              73.73560041482585,
              24.61011008515618
            ],
            [
              73.73542112607397,
              24.612100406745547
            ],
            [
              73.73161919924239,
              24.61154084162238
            ],
            [
              73.73076883137121,
              24.608639471825256
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_006",
        "identifier": "PCL-006",
        "ownerName": "Rajesh Gupta",
        "status": "notified",
        "area": "8.1",
        "surveyNumber": "SVY-106"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73560041482585,
              24.61011008515618
            ],
            [
              73.73955715845764,
              24.610571624498675
            ],
            [
              73.73895120434857,
              24.61392166534654
            ],
            [
              73.73542112607397,
              24.612100406745547
            ],
            [
              73.73560041482585,
              24.61011008515618
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_007",
        "identifier": "PCL-007",
        "ownerName": "Kailash Choudhary",
        "status": "notified",
        "area": "3.8",
        "surveyNumber": "SVY-107"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73955715845764,
              24.610571624498675
            ],
            [
              73.74194070080762,
              24.61170883550483
            ],
            [
              73.74398317477274,
              24.615106163350873
            ],
            [
              73.73895120434857,
              24.61392166534654
            ],
            [
              73.73955715845764,
              24.610571624498675
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_008",
        "identifier": "PCL-008",
        "ownerName": "Amit Lal",
        "status": "identified",
        "area": "2.5",
        "surveyNumber": "SVY-108"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.74194070080762,
              24.61170883550483
            ],
            [
              73.74787319865752,
              24.61295597699904
            ],
            [
              73.7480114627497,
              24.615632610575243
            ],
            [
              73.74398317477274,
              24.615106163350873
            ],
            [
              73.74194070080762,
              24.61170883550483
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_009",
        "identifier": "PCL-009",
        "ownerName": "Pooja Tiwari",
        "status": "possession",
        "area": "7.6",
        "surveyNumber": "SVY-109"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.74787319865752,
              24.61295597699904
            ],
            [
              73.75024418713001,
              24.61355741192907
            ],
            [
              73.75089376730878,
              24.617520004574757
            ],
            [
              73.7480114627497,
              24.615632610575243
            ],
            [
              73.74787319865752,
              24.61295597699904
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_010",
        "identifier": "PCL-010",
        "ownerName": "Govind Ram",
        "status": "identified",
        "area": "4.8",
        "surveyNumber": "SVY-110"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.75024418713001,
              24.61355741192907
            ],
            [
              73.75473425246828,
              24.614688758921048
            ],
            [
              73.75576352017096,
              24.61725464459596
            ],
            [
              73.75089376730878,
              24.617520004574757
            ],
            [
              73.75024418713001,
              24.61355741192907
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_011",
        "identifier": "PCL-011",
        "ownerName": "Pooja Tiwari",
        "status": "possession",
        "area": "9.9",
        "surveyNumber": "SVY-111"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.75473425246828,
              24.614688758921048
            ],
            [
              73.75899534234361,
              24.615961301589792
            ],
            [
              73.75811485182618,
              24.61942990264481
            ],
            [
              73.75576352017096,
              24.61725464459596
            ],
            [
              73.75473425246828,
              24.614688758921048
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_012",
        "identifier": "PCL-012",
        "ownerName": "Suresh Kumar",
        "status": "compensated",
        "area": "3.7",
        "surveyNumber": "SVY-112"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.71599354341181,
              24.6071753717038
            ],
            [
              73.71799297112507,
              24.60967784485674
            ],
            [
              73.71824250500828,
              24.612380929074643
            ],
            [
              73.71504683497285,
              24.611345412845985
            ],
            [
              73.71599354341181,
              24.6071753717038
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_013",
        "identifier": "PCL-013",
        "ownerName": "Suresh Kumar",
        "status": "verified",
        "area": "3.1",
        "surveyNumber": "SVY-113"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.71799297112507,
              24.60967784485674
            ],
            [
              73.72394480077648,
              24.61006476623959
            ],
            [
              73.72307654497162,
              24.61332434077425
            ],
            [
              73.71824250500828,
              24.612380929074643
            ],
            [
              73.71799297112507,
              24.60967784485674
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_014",
        "identifier": "PCL-014",
        "ownerName": "Sunita Verma",
        "status": "closed",
        "area": "4.4",
        "surveyNumber": "SVY-114"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.72394480077648,
              24.61006476623959
            ],
            [
              73.72778811532768,
              24.610334556707777
            ],
            [
              73.72775770672729,
              24.61385012010851
            ],
            [
              73.72307654497162,
              24.61332434077425
            ],
            [
              73.72394480077648,
              24.61006476623959
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_015",
        "identifier": "PCL-015",
        "ownerName": "Rajesh Gupta",
        "status": "closed",
        "area": "2.4",
        "surveyNumber": "SVY-115"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.72778811532768,
              24.610334556707777
            ],
            [
              73.73161919924239,
              24.61154084162238
            ],
            [
              73.73094904768571,
              24.61451111487118
            ],
            [
              73.72775770672729,
              24.61385012010851
            ],
            [
              73.72778811532768,
              24.610334556707777
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_016",
        "identifier": "PCL-016",
        "ownerName": "Amit Lal",
        "status": "notified",
        "area": "4.7",
        "surveyNumber": "SVY-116"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73161919924239,
              24.61154084162238
            ],
            [
              73.73542112607397,
              24.612100406745547
            ],
            [
              73.73603412495105,
              24.616824000171686
            ],
            [
              73.73094904768571,
              24.61451111487118
            ],
            [
              73.73161919924239,
              24.61154084162238
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_017",
        "identifier": "PCL-017",
        "ownerName": "Suresh Kumar",
        "status": "verified",
        "area": "4.0",
        "surveyNumber": "SVY-117"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73542112607397,
              24.612100406745547
            ],
            [
              73.73895120434857,
              24.61392166534654
            ],
            [
              73.73984931948398,
              24.61654247867125
            ],
            [
              73.73603412495105,
              24.616824000171686
            ],
            [
              73.73542112607397,
              24.612100406745547
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_018",
        "identifier": "PCL-018",
        "ownerName": "Suresh Kumar",
        "status": "closed",
        "area": "5.1",
        "surveyNumber": "SVY-118"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73895120434857,
              24.61392166534654
            ],
            [
              73.74398317477274,
              24.615106163350873
            ],
            [
              73.74323095507269,
              24.61775702597696
            ],
            [
              73.73984931948398,
              24.61654247867125
            ],
            [
              73.73895120434857,
              24.61392166534654
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_019",
        "identifier": "PCL-019",
        "ownerName": "Suresh Kumar",
        "status": "acquired",
        "area": "2.9",
        "surveyNumber": "SVY-119"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.74398317477274,
              24.615106163350873
            ],
            [
              73.7480114627497,
              24.615632610575243
            ],
            [
              73.7470274431885,
              24.61905586507801
            ],
            [
              73.74323095507269,
              24.61775702597696
            ],
            [
              73.74398317477274,
              24.615106163350873
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_020",
        "identifier": "PCL-020",
        "ownerName": "Amit Lal",
        "status": "compensated",
        "area": "2.5",
        "surveyNumber": "SVY-120"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.75089376730878,
              24.617520004574757
            ],
            [
              73.75576352017096,
              24.61725464459596
            ],
            [
              73.75506003167236,
              24.621153904119517
            ],
            [
              73.75066651354295,
              24.619530020311135
            ],
            [
              73.75089376730878,
              24.617520004574757
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_021",
        "identifier": "PCL-021",
        "ownerName": "Meena Kumari",
        "status": "possession",
        "area": "9.8",
        "surveyNumber": "SVY-121"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.75576352017096,
              24.61725464459596
            ],
            [
              73.75811485182618,
              24.61942990264481
            ],
            [
              73.7599167561378,
              24.622665580868592
            ],
            [
              73.75506003167236,
              24.621153904119517
            ],
            [
              73.75576352017096,
              24.61725464459596
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_022",
        "identifier": "PCL-022",
        "ownerName": "Rajesh Gupta",
        "status": "acquired",
        "area": "10.0",
        "surveyNumber": "SVY-122"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.71504683497285,
              24.611345412845985
            ],
            [
              73.71824250500828,
              24.612380929074643
            ],
            [
              73.71964748279333,
              24.61449511758703
            ],
            [
              73.71431165362517,
              24.61416704035996
            ],
            [
              73.71504683497285,
              24.611345412845985
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_023",
        "identifier": "PCL-023",
        "ownerName": "Vikram Singh",
        "status": "identified",
        "area": "8.3",
        "surveyNumber": "SVY-123"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.71824250500828,
              24.612380929074643
            ],
            [
              73.72307654497162,
              24.61332434077425
            ],
            [
              73.72393549617406,
              24.616662710981394
            ],
            [
              73.71964748279333,
              24.61449511758703
            ],
            [
              73.71824250500828,
              24.612380929074643
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_024",
        "identifier": "PCL-024",
        "ownerName": "Suresh Kumar",
        "status": "verified",
        "area": "4.7",
        "surveyNumber": "SVY-124"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.72307654497162,
              24.61332434077425
            ],
            [
              73.72775770672729,
              24.61385012010851
            ],
            [
              73.72588834816169,
              24.617642980228304
            ],
            [
              73.72393549617406,
              24.616662710981394
            ],
            [
              73.72307654497162,
              24.61332434077425
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_025",
        "identifier": "PCL-025",
        "ownerName": "Meena Kumari",
        "status": "closed",
        "area": "7.1",
        "surveyNumber": "SVY-125"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.72775770672729,
              24.61385012010851
            ],
            [
              73.73094904768571,
              24.61451111487118
            ],
            [
              73.73191687294077,
              24.61746681784422
            ],
            [
              73.72588834816169,
              24.617642980228304
            ],
            [
              73.72775770672729,
              24.61385012010851
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_026",
        "identifier": "PCL-026",
        "ownerName": "Suresh Kumar",
        "status": "possession",
        "area": "4.3",
        "surveyNumber": "SVY-126"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73603412495105,
              24.616824000171686
            ],
            [
              73.73984931948398,
              24.61654247867125
            ],
            [
              73.73968262655599,
              24.620290589236937
            ],
            [
              73.7359770900464,
              24.619212233813492
            ],
            [
              73.73603412495105,
              24.616824000171686
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_027",
        "identifier": "PCL-027",
        "ownerName": "Rajesh Gupta",
        "status": "verified",
        "area": "3.8",
        "surveyNumber": "SVY-127"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.73984931948398,
              24.61654247867125
            ],
            [
              73.74323095507269,
              24.61775702597696
            ],
            [
              73.74314378040302,
              24.620570708454828
            ],
            [
              73.73968262655599,
              24.620290589236937
            ],
            [
              73.73984931948398,
              24.61654247867125
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_028",
        "identifier": "PCL-028",
        "ownerName": "Govind Ram",
        "status": "acquired",
        "area": "5.1",
        "surveyNumber": "SVY-128"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.74323095507269,
              24.61775702597696
            ],
            [
              73.7470274431885,
              24.61905586507801
            ],
            [
              73.74686262161396,
              24.62260702486242
            ],
            [
              73.74314378040302,
              24.620570708454828
            ],
            [
              73.74323095507269,
              24.61775702597696
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_029",
        "identifier": "PCL-029",
        "ownerName": "Kailash Choudhary",
        "status": "verified",
        "area": "4.2",
        "surveyNumber": "SVY-129"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.7470274431885,
              24.61905586507801
            ],
            [
              73.75066651354295,
              24.619530020311135
            ],
            [
              73.75003717672631,
              24.622294027530454
            ],
            [
              73.74686262161396,
              24.62260702486242
            ],
            [
              73.7470274431885,
              24.61905586507801
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_030",
        "identifier": "PCL-030",
        "ownerName": "Kailash Choudhary",
        "status": "closed",
        "area": "9.6",
        "surveyNumber": "SVY-130"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.75066651354295,
              24.619530020311135
            ],
            [
              73.75506003167236,
              24.621153904119517
            ],
            [
              73.75546479369173,
              24.62451247774309
            ],
            [
              73.75003717672631,
              24.622294027530454
            ],
            [
              73.75066651354295,
              24.619530020311135
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_031",
        "identifier": "PCL-031",
        "ownerName": "Vikram Singh",
        "status": "acquired",
        "area": "4.0",
        "surveyNumber": "SVY-131"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.75506003167236,
              24.621153904119517
            ],
            [
              73.7599167561378,
              24.622665580868592
            ],
            [
              73.75963981678184,
              24.624809732548297
            ],
            [
              73.75546479369173,
              24.62451247774309
            ],
            [
              73.75506003167236,
              24.621153904119517
            ]
          ]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "id": "pcl_032",
        "identifier": "PCL-032",
        "ownerName": "State Govt (Forest)",
        "status": "closed",
        "area": "45.0",
        "surveyNumber": "SVY-GOV1"
      },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [
              73.705,
              24.615000000000002
            ],
            [
              73.71300000000001,
              24.62
            ],
            [
              73.71000000000001,
              24.63
            ],
            [
              73.7,
              24.625
            ],
            [
              73.705,
              24.615000000000002
            ]
          ]
        ]
      }
    }
  ]
};
