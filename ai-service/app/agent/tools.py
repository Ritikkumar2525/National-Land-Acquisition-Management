from typing import Any
from langchain_core.tools import tool
from app.services.db_client import (
    fetch_district_baseline,
    fetch_project_parcels,
    fetch_project_registry,
    fetch_sibling_runs,
)


@tool
def query_project_registry(project_id: str) -> dict[str, Any]:
    """Fetch authoritative project metadata, total_area_acres, and budget from NLAMS PostgreSQL."""
    return fetch_project_registry(project_id) or {}


@tool
def query_parcel_spatial(project_id: str) -> list[dict[str, Any]]:
    """Fetch project parcels with registry acreage, database GIS acreage, and Python geodesic verification."""
    return fetch_project_parcels(project_id)


@tool
def query_district_baseline(district: str) -> dict[str, Any]:
    """Compute historical district compensation and project budget benchmarks."""
    return fetch_district_baseline(district)


@tool
def query_sibling_documents(project_id: str, exclude_run_id: str) -> list[dict[str, Any]]:
    """Fetch previously audited AI runs on other documents in the same project."""
    return fetch_sibling_runs(project_id, exclude_run_id)


def gather_investigation_context(project_id: str, run_id: str) -> dict[str, Any]:
    project = fetch_project_registry(project_id)
    parcels = fetch_project_parcels(project_id)
    district = (project or {}).get("district") or ""
    baseline = fetch_district_baseline(district) if district else {}
    siblings = fetch_sibling_runs(project_id, run_id)
    return {
        "project": project,
        "parcels": parcels,
        "baseline": baseline,
        "siblings": siblings,
    }
