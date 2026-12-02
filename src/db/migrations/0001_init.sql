-- NLAMS Initial PostgreSQL 17 Schema (0001_init.sql)
-- Follows PostgreSQL best practices: TEXT + CHECK constraints, TIMESTAMPTZ,
-- NUMERIC for money/acres, manual FK indexes, GIN JSONB/array indexes,
-- and WGS84 geodesic polygon area + centroid calculation trigger.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ---------------------------------------------------------------------------
-- Shared trigger helper for updated_at
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- 1. Organizations
-- ---------------------------------------------------------------------------
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ministry', 'state', 'district', 'agency')),
  state TEXT,
  district TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX organizations_type_idx ON organizations (type);

-- ---------------------------------------------------------------------------
-- 2. Users
-- ---------------------------------------------------------------------------
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (
    role IN ('central_ministry', 'state_government', 'district_authority', 'implementing_agency', 'admin')
  ),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX users_email_lower_uidx ON users (LOWER(email));
CREATE INDEX users_org_idx ON users (organization_id);
CREATE INDEX users_role_idx ON users (role);

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Email OTP Challenges
-- ---------------------------------------------------------------------------
CREATE TABLE auth_otps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('login', 'signup', 'google_link')),
  otp_hash TEXT NOT NULL,
  pending_name TEXT,
  pending_role TEXT CHECK (
    pending_role IS NULL OR
    pending_role IN ('central_ministry', 'state_government', 'district_authority', 'implementing_agency', 'admin')
  ),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX auth_otps_email_lower_idx ON auth_otps (LOWER(email), created_at DESC);

-- ---------------------------------------------------------------------------
-- 4. Sessions
-- ---------------------------------------------------------------------------
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  keep_logged_in BOOLEAN NOT NULL DEFAULT FALSE,
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX sessions_user_idx ON sessions (user_id);
CREATE INDEX sessions_expires_idx ON sessions (expires_at);

-- ---------------------------------------------------------------------------
-- 5. Projects
-- ---------------------------------------------------------------------------
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  state TEXT NOT NULL,
  district TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'active', 'under-review', 'approved', 'in-progress', 'completed', 'closed')
  ),
  total_area_acres NUMERIC(12, 4) NOT NULL CHECK (total_area_acres >= 0),
  acquired_area_acres NUMERIC(12, 4) NOT NULL DEFAULT 0 CHECK (acquired_area_acres >= 0),
  total_parcels_target INTEGER NOT NULL DEFAULT 0 CHECK (total_parcels_target >= 0),
  total_families_target INTEGER NOT NULL DEFAULT 0 CHECK (total_families_target >= 0),
  budget_inr NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (budget_inr >= 0),
  budget_spent_inr NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (budget_spent_inr >= 0),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  start_date DATE,
  estimated_completion DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX projects_status_idx ON projects (status);
CREATE INDEX projects_state_district_idx ON projects (state, district);
CREATE INDEX projects_org_idx ON projects (organization_id);

CREATE TRIGGER trg_projects_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Proposals
-- ---------------------------------------------------------------------------
CREATE TABLE proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  land_requirement_acres NUMERIC(12, 4) NOT NULL CHECK (land_requirement_acres > 0),
  estimated_budget_inr NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (estimated_budget_inr >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'submitted', 'under-verification', 'verified', 'under-approval', 'approved', 'rejected')
  ),
  submitted_by UUID REFERENCES users(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX proposals_project_idx ON proposals (project_id);
CREATE INDEX proposals_status_idx ON proposals (status);

CREATE TRIGGER trg_proposals_updated_at
BEFORE UPDATE ON proposals
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Parcels (GeoJSON Polygon + WGS84 geodesic area & centroid trigger)
-- ---------------------------------------------------------------------------
CREATE TABLE parcels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  locality TEXT NOT NULL,
  survey_number TEXT NOT NULL,
  land_type TEXT NOT NULL CHECK (
    land_type IN ('Agricultural', 'Residential', 'Commercial', 'Industrial', 'Barren', 'Forest')
  ),
  area_acres NUMERIC(12, 4) NOT NULL CHECK (area_acres > 0),
  status TEXT NOT NULL DEFAULT 'identified' CHECK (
    status IN ('identified', 'verified', 'notified', 'acquired', 'compensated', 'possession', 'closed', 'disputed')
  ),
  owner_name TEXT NOT NULL,
  owner_aadhar_masked TEXT,
  kyc_verified BOOLEAN NOT NULL DEFAULT FALSE,
  centroid_lng DOUBLE PRECISION NOT NULL,
  centroid_lat DOUBLE PRECISION NOT NULL,
  boundary_geojson JSONB NOT NULL CHECK (jsonb_typeof(boundary_geojson) = 'object'),
  gis_calculated_acres NUMERIC(12, 4),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, survey_number)
);

CREATE INDEX parcels_project_status_idx ON parcels (project_id, status);
CREATE INDEX parcels_status_idx ON parcels (status);
CREATE INDEX parcels_boundary_gin_idx ON parcels USING GIN (boundary_geojson);

CREATE OR REPLACE FUNCTION compute_parcel_gis_metrics()
RETURNS TRIGGER AS $$
DECLARE
  ring JSONB;
  n INTEGER;
  i INTEGER;
  j INTEGER;
  sum_lat DOUBLE PRECISION := 0;
  sum_lng DOUBLE PRECISION := 0;
  ref_lat_rad DOUBLE PRECISION;
  m_per_deg_lat CONSTANT DOUBLE PRECISION := 111132.92;
  m_per_deg_lng DOUBLE PRECISION;
  x1 DOUBLE PRECISION;
  y1 DOUBLE PRECISION;
  x2 DOUBLE PRECISION;
  y2 DOUBLE PRECISION;
  area_sqm DOUBLE PRECISION := 0;
  count_pts INTEGER;
BEGIN
  IF NEW.boundary_geojson IS NOT NULL AND jsonb_typeof(NEW.boundary_geojson->'coordinates'->0) = 'array' THEN
    ring := NEW.boundary_geojson->'coordinates'->0;
    n := jsonb_array_length(ring);
    IF n >= 3 THEN
      count_pts := CASE
        WHEN (ring->0->>0)::DOUBLE PRECISION = (ring->(n - 1)->>0)::DOUBLE PRECISION
         AND (ring->0->>1)::DOUBLE PRECISION = (ring->(n - 1)->>1)::DOUBLE PRECISION
        THEN n - 1
        ELSE n
      END;
      IF count_pts < 3 THEN
        count_pts := n;
      END IF;

      FOR i IN 0..(count_pts - 1) LOOP
        sum_lng := sum_lng + (ring->i->>0)::DOUBLE PRECISION;
        sum_lat := sum_lat + (ring->i->>1)::DOUBLE PRECISION;
      END LOOP;

      IF NEW.centroid_lng IS NULL THEN
        NEW.centroid_lng := sum_lng / count_pts;
      END IF;
      IF NEW.centroid_lat IS NULL THEN
        NEW.centroid_lat := sum_lat / count_pts;
      END IF;

      ref_lat_rad := radians(sum_lat / count_pts);
      m_per_deg_lng := 111412.84 * cos(ref_lat_rad) - 93.5 * cos(3 * ref_lat_rad);

      FOR i IN 0..(n - 1) LOOP
        j := (i + 1) % n;
        x1 := (ring->i->>0)::DOUBLE PRECISION * m_per_deg_lng;
        y1 := (ring->i->>1)::DOUBLE PRECISION * m_per_deg_lat;
        x2 := (ring->j->>0)::DOUBLE PRECISION * m_per_deg_lng;
        y2 := (ring->j->>1)::DOUBLE PRECISION * m_per_deg_lat;
        area_sqm := area_sqm + (x1 * y2 - x2 * y1);
      END LOOP;

      NEW.gis_calculated_acres := ROUND((ABS(area_sqm) / 2.0 / 4046.8564224)::NUMERIC, 4);
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_parcels_gis_metrics
BEFORE INSERT OR UPDATE OF boundary_geojson, centroid_lng, centroid_lat ON parcels
FOR EACH ROW EXECUTE FUNCTION compute_parcel_gis_metrics();

-- ---------------------------------------------------------------------------
-- 8. Compensations (LARR 2013 calculation breakdown + disbursement trail)
-- ---------------------------------------------------------------------------
CREATE TABLE compensations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  parcel_id UUID NOT NULL UNIQUE REFERENCES parcels(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL,
  owner_aadhar_masked TEXT,
  bank_name TEXT,
  account_number_masked TEXT,
  ifsc_code TEXT,
  base_land_value_inr NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (base_land_value_inr >= 0),
  solatium_amount_inr NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (solatium_amount_inr >= 0),
  structures_value_inr NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (structures_value_inr >= 0),
  assessed_amount_inr NUMERIC(14, 2) NOT NULL CHECK (assessed_amount_inr >= 0),
  disbursed_amount_inr NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (
    disbursed_amount_inr >= 0 AND disbursed_amount_inr <= assessed_amount_inr
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'assessed', 'approved', 'disbursed', 'disputed')
  ),
  payment_method TEXT NOT NULL DEFAULT 'DBT' CHECK (
    payment_method IN ('DBT', 'Cheque', 'RTGS', 'Escrow')
  ),
  utr_number TEXT,
  assessed_at TIMESTAMPTZ,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  disbursed_at TIMESTAMPTZ,
  sla_due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX compensations_project_status_idx ON compensations (project_id, status);
CREATE INDEX compensations_parcel_idx ON compensations (parcel_id);

CREATE TRIGGER trg_compensations_updated_at
BEFORE UPDATE ON compensations
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 9. Affected Families & Dependents
-- ---------------------------------------------------------------------------
CREATE TABLE affected_families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parcel_id UUID REFERENCES parcels(id) ON DELETE SET NULL,
  head_of_family TEXT NOT NULL,
  members_count INTEGER NOT NULL CHECK (members_count > 0),
  address TEXT NOT NULL,
  rr_status TEXT NOT NULL DEFAULT 'identified' CHECK (
    rr_status IN ('identified', 'surveyed', 'plan-prepared', 'in-progress', 'resettled', 'rehabilitated', 'completed')
  ),
  compensation_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    compensation_status IN ('pending', 'assessed', 'approved', 'disbursed', 'disputed')
  ),
  housing_plot_allocation TEXT,
  skill_program_enrolled TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX affected_families_project_idx ON affected_families (project_id);
CREATE INDEX affected_families_parcel_idx ON affected_families (parcel_id);
CREATE INDEX affected_families_rr_status_idx ON affected_families (rr_status);

CREATE TRIGGER trg_affected_families_updated_at
BEFORE UPDATE ON affected_families
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES affected_families(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relation TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 0 AND age <= 130),
  occupation_skill TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX family_members_family_idx ON family_members (family_id);

-- ---------------------------------------------------------------------------
-- 10. Rehabilitation & Resettlement (R&R) Records
-- ---------------------------------------------------------------------------
CREATE TABLE rr_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  family_id UUID NOT NULL REFERENCES affected_families(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('resettlement', 'rehabilitation')),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'plan-prepared' CHECK (
    status IN ('identified', 'surveyed', 'plan-prepared', 'in-progress', 'resettled', 'rehabilitated', 'completed')
  ),
  benefits TEXT[] NOT NULL DEFAULT '{}',
  start_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  completion_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX rr_records_family_idx ON rr_records (family_id);
CREATE INDEX rr_records_project_idx ON rr_records (project_id);
CREATE INDEX rr_records_benefits_gin_idx ON rr_records USING GIN (benefits);

CREATE TRIGGER trg_rr_records_updated_at
BEFORE UPDATE ON rr_records
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 11. Possessions
-- ---------------------------------------------------------------------------
CREATE TABLE possessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  parcel_id UUID NOT NULL UNIQUE REFERENCES parcels(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  possession_date TIMESTAMPTZ NOT NULL,
  authority TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'taken', 'recorded', 'disputed')),
  document_ids UUID[] NOT NULL DEFAULT '{}',
  certificate_number TEXT UNIQUE,
  recorded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX possessions_project_status_idx ON possessions (project_id, status);
CREATE INDEX possessions_parcel_idx ON possessions (parcel_id);

CREATE TRIGGER trg_possessions_updated_at
BEFORE UPDATE ON possessions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 12. Document Vault & Versions
-- ---------------------------------------------------------------------------
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parcel_id UUID REFERENCES parcels(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (
    type IN (
      'land_acquisition_proposal',
      'survey_report',
      'land_record',
      'compensation_document',
      'approval_document',
      'rr_document',
      'possession_document',
      'other'
    )
  ),
  category TEXT NOT NULL DEFAULT 'legal' CHECK (category IN ('legal', 'technical', 'financial', 'administrative')),
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  storage_key TEXT NOT NULL,
  checksum_sha256 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  ai_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    ai_status IN ('pending', 'queued', 'processing', 'verified', 'flagged', 'failed')
  ),
  current_version INTEGER NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX documents_project_idx ON documents (project_id);
CREATE INDEX documents_parcel_idx ON documents (parcel_id);
CREATE INDEX documents_ai_status_idx ON documents (ai_status);

CREATE TABLE document_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number >= 1),
  storage_key TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  checksum_sha256 TEXT NOT NULL,
  changes_summary TEXT NOT NULL,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number)
);

CREATE INDEX document_versions_doc_idx ON document_versions (document_id);

-- ---------------------------------------------------------------------------
-- 13. Python AI Agent Runs, Steps & Findings
-- ---------------------------------------------------------------------------
CREATE TABLE ai_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  document_version INTEGER NOT NULL DEFAULT 1,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (
    status IN ('queued', 'parsing', 'classifying', 'extracting', 'validating', 'investigating', 'comparing', 'completed', 'failed')
  ),
  current_step TEXT NOT NULL DEFAULT 'upload',
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  classification TEXT,
  confidence NUMERIC(5, 4) NOT NULL DEFAULT 0 CHECK (confidence >= 0 AND confidence <= 1),
  pages_processed INTEGER NOT NULL DEFAULT 0 CHECK (pages_processed >= 0),
  rules_run INTEGER NOT NULL DEFAULT 0 CHECK (rules_run >= 0),
  processing_time_ms INTEGER CHECK (processing_time_ms IS NULL OR processing_time_ms >= 0),
  model_used TEXT,
  extracted_fields JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(extracted_fields) = 'object'),
  agent_summary TEXT,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX ai_runs_document_idx ON ai_runs (document_id, started_at DESC);
CREATE INDEX ai_runs_project_idx ON ai_runs (project_id);
CREATE INDEX ai_runs_status_idx ON ai_runs (status);
CREATE INDEX ai_runs_extracted_gin_idx ON ai_runs USING GIN (extracted_fields);

CREATE TABLE ai_run_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES ai_runs(id) ON DELETE CASCADE,
  step_order INTEGER NOT NULL CHECK (step_order BETWEEN 1 AND 9),
  step_key TEXT NOT NULL CHECK (
    step_key IN ('upload', 'parse', 'classify', 'extract', 'self_check', 'investigate', 'compare', 'findings', 'review')
  ),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  duration_ms INTEGER CHECK (duration_ms IS NULL OR duration_ms >= 0),
  detail_json JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(detail_json) = 'object'),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  UNIQUE (run_id, step_key)
);

CREATE INDEX ai_run_steps_run_idx ON ai_run_steps (run_id, step_order);

CREATE TABLE ai_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  slug_id TEXT UNIQUE,
  run_id UUID NOT NULL REFERENCES ai_runs(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  parcel_id UUID REFERENCES parcels(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (
    type IN (
      'missing_information',
      'internal_conflict',
      'database_mismatch',
      'document_mismatch',
      'possible_duplicate',
      'workflow_inconsistency',
      'low_confidence',
      'potential_anomaly'
    )
  ),
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence JSONB NOT NULL CHECK (jsonb_typeof(evidence) = 'object'),
  recommendation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  resolution_action TEXT CHECK (
    resolution_action IS NULL OR
    resolution_action IN ('accept_system', 'override_with_doc', 'manual_note', 'dismissed')
  ),
  resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ai_findings_run_idx ON ai_findings (run_id);
CREATE INDEX ai_findings_project_status_idx ON ai_findings (project_id, status);
CREATE INDEX ai_findings_severity_idx ON ai_findings (severity) WHERE status = 'open';
CREATE INDEX ai_findings_evidence_gin_idx ON ai_findings USING GIN (evidence);

-- ---------------------------------------------------------------------------
-- 14. Notifications & Immutable Audit Trail
-- ---------------------------------------------------------------------------
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug_id TEXT UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  target_role TEXT CHECK (
    target_role IS NULL OR
    target_role IN ('central_ministry', 'state_government', 'district_authority', 'implementing_agency', 'admin')
  ),
  type TEXT NOT NULL CHECK (type IN ('info', 'warning', 'action', 'success')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  action_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notifications_user_read_idx ON notifications (user_id, read, created_at DESC);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug_id TEXT UNIQUE,
  action TEXT NOT NULL,
  module TEXT NOT NULL CHECK (
    module IN ('auth', 'projects', 'proposals', 'gis', 'compensation', 'families', 'rr', 'possession', 'documents', 'ai', 'system')
  ),
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  entity TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  details TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(metadata) = 'object'),
  ip_address INET,
  prev_hash TEXT,
  record_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_created_idx ON audit_logs (created_at DESC);
CREATE INDEX audit_logs_module_severity_idx ON audit_logs (module, severity);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity, entity_id);

-- ---------------------------------------------------------------------------
-- Migration Tracking Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schema_migrations (
  filename TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
