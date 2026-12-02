-- ============================================================================
-- Migration 0002: AI Spatial Corridor Sync, Owners JSON Metadata & GIS Support
-- ============================================================================

CREATE TABLE IF NOT EXISTS acquisition_corridors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  run_id UUID REFERENCES ai_runs(id) ON DELETE SET NULL,
  corridor_geojson JSONB NOT NULL CHECK (jsonb_typeof(corridor_geojson) = 'object'),
  vertices_json JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(vertices_json) = 'array'),
  corridor_acres NUMERIC(12, 4) NOT NULL CHECK (corridor_acres >= 0),
  matched_parcels_count INTEGER NOT NULL DEFAULT 0,
  matched_owners_count INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(metadata) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, document_id)
);

CREATE INDEX IF NOT EXISTS acquisition_corridors_project_idx
  ON acquisition_corridors (project_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_acquisition_corridors_updated_at ON acquisition_corridors;
CREATE TRIGGER trg_acquisition_corridors_updated_at
BEFORE UPDATE ON acquisition_corridors
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE parcels ADD COLUMN IF NOT EXISTS gis_code TEXT;
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS plot_no TEXT;
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS overlap_fraction NUMERIC(6, 4) NOT NULL DEFAULT 1.0000;
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS full_plot_acres NUMERIC(12, 4);
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS full_plot_geojson JSONB;
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS owners_json JSONB NOT NULL DEFAULT '[]';
ALTER TABLE parcels ADD COLUMN IF NOT EXISTS source_run_id UUID REFERENCES ai_runs(id) ON DELETE SET NULL;

ALTER TABLE affected_families ADD COLUMN IF NOT EXISTS source_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS affected_families_source_key_uq
  ON affected_families (project_id, source_key)
  WHERE source_key IS NOT NULL;

ALTER TABLE family_members DROP CONSTRAINT IF EXISTS family_members_age_check;
ALTER TABLE family_members ALTER COLUMN age DROP NOT NULL;
ALTER TABLE family_members
  ADD CONSTRAINT family_members_age_check CHECK (age IS NULL OR (age >= 0 AND age <= 130));

-- Upgrade GIS trigger to handle both Polygon and MultiPolygon cleanly
CREATE OR REPLACE FUNCTION compute_parcel_gis_metrics()
RETURNS TRIGGER AS $$
DECLARE
  rings_arr JSONB;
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
  IF NEW.boundary_geojson IS NOT NULL AND NEW.boundary_geojson->'coordinates' IS NOT NULL THEN
    IF NEW.boundary_geojson->>'type' = 'MultiPolygon' THEN
      rings_arr := NEW.boundary_geojson->'coordinates'->0;
    ELSE
      rings_arr := NEW.boundary_geojson->'coordinates';
    END IF;

    IF jsonb_typeof(rings_arr->0) = 'array' THEN
      ring := rings_arr->0;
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
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
