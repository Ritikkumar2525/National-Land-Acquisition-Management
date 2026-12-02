// User & Auth
export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: Organization;
  avatar?: string;
}

export type UserRole = 'central_ministry' | 'state_government' | 'district_authority' | 'implementing_agency' | 'admin';

export interface Organization {
  id: string;
  name: string;
  type: 'ministry' | 'state' | 'district' | 'agency';
  state?: string;
  district?: string;
}

// Project & Proposal
export interface Project {
  id: string;
  name: string;
  description: string;
  state: string;
  district: string;
  status: ProjectStatus;
  totalArea: number; // acres
  acquiredArea: number;
  totalParcels: number;
  totalFamilies: number;
  totalCompensation: number;
  createdAt: string;
  updatedAt: string;
  organization: Organization;
  proposals: Proposal[];
  // Alias properties used by dashboard pages
  areaAcquired?: number;
  budget?: number;
  parcelsCount?: number;
  familiesAffected?: number;
  startDate?: string;
}

export type ProjectStatus = 'draft' | 'active' | 'under-review' | 'approved' | 'in-progress' | 'completed' | 'closed';

export interface Proposal {
  id: string;
  projectId: string;
  title: string;
  description: string;
  landRequirement: number; // acres
  status: ProposalStatus;
  submittedBy: string;
  submittedAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export type ProposalStatus = 'draft' | 'submitted' | 'under-verification' | 'verified' | 'under-approval' | 'approved' | 'rejected';

// Parcel & GIS
export interface Parcel {
  id: string;
  projectId: string;
  identifier: string; // e.g., "PCL-001"
  locality: string;
  area: number; // acres
  status: ParcelStatus;
  ownerName: string;
  coordinates: [number, number]; // [lng, lat]
  geometry?: { type: 'Polygon'; coordinates: number[][][] };
  surveyNumber: string;
  landType: string;
  createdAt: string;
}

export type ParcelStatus = 'identified' | 'verified' | 'notified' | 'acquired' | 'compensated' | 'possession' | 'closed';

// Compensation
export interface Compensation {
  id: string;
  parcelId: string;
  projectId: string;
  ownerName: string;
  assessedAmount: number;
  disbursedAmount: number;
  status: CompensationStatus;
  assessedAt: string;
  disbursedAt?: string;
}

export type CompensationStatus = 'pending' | 'assessed' | 'approved' | 'disbursed' | 'disputed';

// Affected Family & R&R
export interface AffectedFamily {
  id: string;
  projectId: string;
  headOfFamily: string;
  members: number;
  address: string;
  rrStatus: RRStatus;
  compensationStatus: CompensationStatus;
  parcelId?: string;
}

export type RRStatus = 'identified' | 'surveyed' | 'plan-prepared' | 'in-progress' | 'resettled' | 'rehabilitated' | 'completed';

export interface RRRecord {
  id: string;
  familyId: string;
  projectId: string;
  type: 'resettlement' | 'rehabilitation';
  description: string;
  status: RRStatus;
  startDate: string;
  completionDate?: string;
  benefits: string[];
}

// Possession
export interface Possession {
  id: string;
  parcelId: string;
  projectId: string;
  possessionDate: string;
  authority: string;
  status: 'pending' | 'taken' | 'recorded' | 'disputed';
  documents: string[];
}

// Document
export interface Document {
  id: string;
  projectId: string;
  name: string;
  type: DocumentType;
  size: number;
  uploadedBy: string;
  uploadedAt: string;
  versions: DocumentVersion[];
  status: 'active' | 'archived';
  aiRuns?: AIRun[];
  // Aliases used by dashboard pages
  project?: string;
  versionsCount?: number;
  uploadDate?: string;
  aiStatus?: string;
}

export type DocumentType = 
  | 'land_acquisition_proposal'
  | 'survey_report'
  | 'land_record'
  | 'compensation_document'
  | 'approval_document'
  | 'rr_document'
  | 'possession_document'
  | 'other';

export interface DocumentVersion {
  id: string;
  version: number;
  uploadedAt: string;
  uploadedBy: string;
  size: number;
  changes: string;
}

// AI
export interface AIRun {
  id: string;
  documentId: string;
  status: AIRunStatus;
  startedAt: string;
  completedAt?: string;
  classification?: DocumentType;
  confidence: number;
  extractedFields: Record<string, unknown>;
  findings: AIFinding[];
  progress: number;
  // Aliases
  document?: { name: string; type: string };
  stats?: { fieldsExtracted: number; findingsCount: number; pagesProcessed: number; confidenceScore?: number };
}

export type AIRunStatus = 'queued' | 'parsing' | 'classifying' | 'extracting' | 'validating' | 'investigating' | 'comparing' | 'completed' | 'failed';

export interface AIFinding {
  id: string;
  runId: string;
  type: FindingType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidence: AIEvidence;
  recommendation: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolvedBy?: string;
  resolvedAt?: string;
  resolution?: string;
}

export type FindingType = 
  | 'missing_information'
  | 'internal_conflict'
  | 'database_mismatch'
  | 'document_mismatch'
  | 'possible_duplicate'
  | 'workflow_inconsistency'
  | 'low_confidence'
  | 'potential_anomaly';

export interface AIEvidence {
  documentName: string;
  page?: number;
  field: string;
  value: string;
  sourceText?: string;
  confidence: number;
  comparedValue?: string;
  comparedSource?: string;
  extractedValue?: string;
  pageNumber?: number;
}

// Notification
export interface Notification {
  id: string;
  type: 'info' | 'warning' | 'action' | 'success';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  actionUrl?: string;
  timeAgo?: string;
}

// Audit
export interface AuditLog {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  userId: string;
  userName: string;
  timestamp: string;
  details: string;
  ipAddress?: string;
  user?: { name: string; role: string };
}

// Dashboard KPIs
export interface DashboardKPIs {
  totalProjects: number;
  activeProjects: number;
  totalLandArea: number;
  acquiredArea: number;
  totalFamilies: number;
  resettledFamilies: number;
  totalCompensation: number;
  disbursedCompensation: number;
  pendingApprovals: number;
  aiFindings: number;
  documentsProcessed: number;
  parcelsManaged: number;
}
