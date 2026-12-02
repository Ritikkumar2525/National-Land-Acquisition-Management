import json
import math
from typing import Any
import psycopg
from psycopg.rows import dict_row
from app.config import get_settings


def _connect():
    settings = get_settings()
    return psycopg.connect(settings.database_url, row_factory=dict_row)


def _connect_readonly():
    settings = get_settings()
    dsn = settings.ai_readonly_database_url or settings.database_url
    return psycopg.connect(dsn, row_factory=dict_row)


def compute_geodesic_acres(boundary_geojson: dict[str, Any] | None) -> float | None:
    """Compute approximate WGS84 geodesic polygon acreage matching NLAMS DB trigger."""
    if not boundary_geojson:
        return None
    coords = boundary_geojson.get("coordinates")
    if not isinstance(coords, list) or not coords:
        return None

    rings = coords[0] if boundary_geojson.get("type") == "MultiPolygon" else coords
    if not isinstance(rings, list) or not rings:
        return None
    ring = rings[0]
    if not isinstance(ring, list) or len(ring) < 3:
        return None

    pts = ring[:-1] if len(ring) > 3 and ring[0] == ring[-1] else ring
    if len(pts) < 3:
        return None

    avg_lat = sum(float(p[1]) for p in pts) / len(pts)
    ref_lat_rad = math.radians(avg_lat)
    m_per_deg_lat = 111132.92
    m_per_deg_lng = 111412.84 * math.cos(ref_lat_rad) - 93.5 * math.cos(3 * ref_lat_rad)

    area_sqm = 0.0
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        x1 = float(ring[i][0]) * m_per_deg_lng
        y1 = float(ring[i][1]) * m_per_deg_lat
        x2 = float(ring[j][0]) * m_per_deg_lng
        y2 = float(ring[j][1]) * m_per_deg_lat
        area_sqm += x1 * y2 - x2 * y1

    return round(abs(area_sqm) / 2.0 / 4046.8564224, 4)


def fetch_project_registry(project_id: str) -> dict[str, Any] | None:
    with _connect_readonly() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT id::text, code, slug_id, name, state, district, status,
                   total_area_acres::float8 AS total_area_acres,
                   acquired_area_acres::float8 AS acquired_area_acres,
                   budget_inr::float8 AS budget_inr,
                   budget_spent_inr::float8 AS budget_spent_inr
            FROM projects
            WHERE id::text = %s OR slug_id = %s OR code = %s
            LIMIT 1
            """,
            (project_id, project_id, project_id),
        )
        row = cur.fetchone()
        return dict(row) if row else None


def fetch_project_parcels(project_id: str) -> list[dict[str, Any]]:
    with _connect_readonly() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT pc.id::text, pc.code, pc.survey_number, pc.locality, pc.land_type,
                   pc.area_acres::float8 AS area_acres,
                   pc.gis_calculated_acres::float8 AS gis_calculated_acres,
                   pc.owner_name, pc.status, pc.boundary_geojson,
                   c.assessed_amount_inr::float8 AS assessed_compensation_inr,
                   c.disbursed_amount_inr::float8 AS disbursed_compensation_inr,
                   c.utr_number
            FROM parcels pc
            LEFT JOIN compensations c ON c.parcel_id = pc.id
            WHERE pc.project_id::text = %s
            ORDER BY pc.code ASC
            """,
            (project_id,),
        )
        rows = [dict(r) for r in cur.fetchall()]
        for r in rows:
            r["python_geodesic_acres"] = compute_geodesic_acres(r.get("boundary_geojson"))
            r.pop("boundary_geojson", None)
        return rows


def fetch_district_baseline(district: str) -> dict[str, Any]:
    with _connect_readonly() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT COUNT(*)::int AS parcel_awards,
                   COALESCE(AVG(c.assessed_amount_inr / NULLIF(pc.area_acres, 0)), 0)::float8 AS avg_inr_per_acre,
                   COALESCE(AVG(pr.budget_inr), 0)::float8 AS avg_project_budget_inr
            FROM compensations c
            INNER JOIN parcels pc ON pc.id = c.parcel_id
            INNER JOIN projects pr ON pr.id = c.project_id
            WHERE LOWER(pr.district) = LOWER(%s)
            """,
            (district,),
        )
        row = cur.fetchone() or {}
        return dict(row)


def fetch_sibling_runs(project_id: str, exclude_run_id: str) -> list[dict[str, Any]]:
    with _connect_readonly() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT ar.id::text, ar.code, d.name AS document_name, ar.classification,
                   ar.extracted_fields, ar.completed_at::text
            FROM ai_runs ar
            INNER JOIN documents d ON d.id = ar.document_id
            WHERE ar.project_id::text = %s AND ar.id::text <> %s AND ar.status = 'completed'
            ORDER BY ar.completed_at DESC NULLS LAST
            LIMIT 10
            """,
            (project_id, exclude_run_id),
        )
        return [dict(r) for r in cur.fetchall()]


def update_run_progress(
    run_id: str,
    *,
    status: str,
    current_step: str,
    progress: int,
    classification: str | None = None,
    confidence: float | None = None,
    pages_processed: int | None = None,
    rules_run: int | None = None,
    processing_time_ms: int | None = None,
    model_used: str | None = None,
    extracted_fields: dict[str, Any] | None = None,
    agent_summary: str | None = None,
    error_message: str | None = None,
    completed: bool = False,
) -> None:
    with _connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            UPDATE ai_runs
            SET status = %s,
                current_step = %s,
                progress = %s,
                classification = COALESCE(%s, classification),
                confidence = COALESCE(%s, confidence),
                pages_processed = COALESCE(%s, pages_processed),
                rules_run = COALESCE(%s, rules_run),
                processing_time_ms = COALESCE(%s, processing_time_ms),
                model_used = COALESCE(%s, model_used),
                extracted_fields = COALESCE(%s::jsonb, extracted_fields),
                agent_summary = COALESCE(%s, agent_summary),
                error_message = COALESCE(%s, error_message),
                completed_at = CASE WHEN %s THEN now() ELSE completed_at END
            WHERE id::text = %s
            """,
            (
                status,
                current_step,
                progress,
                classification,
                confidence,
                pages_processed,
                rules_run,
                processing_time_ms,
                model_used,
                json.dumps(extracted_fields) if extracted_fields is not None else None,
                agent_summary,
                error_message,
                completed,
                run_id,
            ),
        )
        conn.commit()


def upsert_run_step(
    run_id: str,
    step_order: int,
    step_key: str,
    status: str,
    duration_ms: int | None = None,
    detail: dict[str, Any] | None = None,
) -> None:
    with _connect() as conn, conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO ai_run_steps (run_id, step_order, step_key, status, duration_ms, detail_json, started_at, completed_at)
            VALUES (%s, %s, %s, %s, %s, %s::jsonb, now(), CASE WHEN %s IN ('completed', 'failed') THEN now() ELSE NULL END)
            ON CONFLICT (run_id, step_key) DO UPDATE SET
              status = EXCLUDED.status,
              duration_ms = COALESCE(EXCLUDED.duration_ms, ai_run_steps.duration_ms),
              detail_json = EXCLUDED.detail_json,
              started_at = COALESCE(ai_run_steps.started_at, now()),
              completed_at = CASE
                WHEN EXCLUDED.status IN ('completed', 'failed') THEN now()
                ELSE ai_run_steps.completed_at
              END
            """,
            (run_id, step_order, step_key, status, duration_ms, json.dumps(detail or {}), status),
        )
        conn.commit()


def persist_findings_and_doc_status(
    run_id: str,
    document_id: str,
    project_id: str,
    parcel_id: str | None,
    findings: list[dict[str, Any]],
) -> int:
    with _connect() as conn, conn.cursor() as cur:
        cur.execute("DELETE FROM ai_findings WHERE run_id::text = %s", (run_id,))
        for idx, f in enumerate(findings, start=1):
            code = f"FND-{run_id[:6].upper()}-{idx:02d}"
            cur.execute(
                """
                INSERT INTO ai_findings (
                  code, run_id, project_id, document_id, parcel_id,
                  type, severity, title, description, evidence, recommendation, status
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb, %s, 'open')
                """,
                (
                    code,
                    run_id,
                    project_id,
                    document_id,
                    parcel_id,
                    f["type"],
                    f["severity"],
                    f["title"],
                    f["description"],
                    json.dumps(f["evidence"]),
                    f["recommendation"],
                ),
            )

        ai_status = "flagged" if len(findings) > 0 else "verified"
        cur.execute(
            "UPDATE documents SET ai_status = %s WHERE id::text = %s",
            (ai_status, document_id),
        )
        conn.commit()
    return len(findings)
