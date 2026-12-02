from typing import Any
from app.agent.tools import gather_investigation_context
from app.schemas.state import AgentState
from app.services.spatial_matcher import match_corridor_against_data_json


def execute_investigate(state: AgentState) -> dict[str, Any]:
    patch: dict[str, Any] = {}
    if not state.get("db_context"):
        patch["db_context"] = gather_investigation_context(state["project_id"], state["run_id"])

    extracted = dict(state.get("extracted_fields") or {})
    vertices = extracted.get("corridor_vertices") or []
    if len(vertices) >= 3 and not state.get("corridor_match_result"):
        match_res = match_corridor_against_data_json(vertices)
        patch["corridor_match_result"] = match_res
        extracted["corridor_spatial_summary"] = {
            "hasPolygon": match_res.get("hasPolygon"),
            "geometryValid": match_res.get("geometryValid"),
            "corridorAcres": match_res.get("corridorAcres"),
            "matchedParcelsCount": len(match_res.get("matchedParcels") or []),
            "stakeholdersCount": len(match_res.get("deduplicatedStakeholders") or []),
            "uncachedVillagesCount": len(match_res.get("uncachedVillages") or []),
            "warnings": match_res.get("warnings") or [],
        }
        patch["extracted_fields"] = extracted

    return patch
