import time
from typing import Any
from app.schemas.state import AgentState
from app.services.callback_client import send_completion_callback, send_corridor_sync
from app.services.db_client import update_run_progress, upsert_run_step


async def execute_review_gate(state: AgentState, *, persist: bool = True) -> dict[str, Any]:
    findings = state.get("findings") or []
    corridor_match = state.get("corridor_match_result") or {}
    step_status = "running" if len(findings) > 0 else "completed"
    elapsed_ms = max(
        1,
        int(time.monotonic() * 1000) - int(state.get("started_at_ms") or int(time.monotonic() * 1000)),
    )

    patch: dict[str, Any] = {}
    if persist:
        if corridor_match.get("hasPolygon") and corridor_match.get("corridorGeojson"):
            sync_resp = await send_corridor_sync(
                state.get("callback_url"),
                {
                    "runId": state["run_id"],
                    "documentId": state["document_id"],
                    "documentName": state.get("document_name") or "Corridor Document",
                    "projectId": state["project_id"],
                    "corridorGeojson": corridor_match["corridorGeojson"],
                    "vertices": corridor_match.get("vertices") or [],
                    "corridorAcres": corridor_match.get("corridorAcres") or 0,
                    "matchedParcels": corridor_match.get("matchedParcels") or [],
                    "deduplicatedStakeholders": corridor_match.get("deduplicatedStakeholders") or [],
                },
            )
            if sync_resp:
                patch["corridor_sync_response"] = sync_resp

        upsert_run_step(
            state["run_id"],
            9,
            "review",
            step_status,
            None,
            {"findingsCount": len(findings), "requiresHumanAction": len(findings) > 0},
        )
        update_run_progress(
            state["run_id"],
            status="completed",
            current_step="review",
            progress=100,
            processing_time_ms=elapsed_ms,
            rules_run=state.get("rules_run") or 42,
            agent_summary=state.get("agent_summary"),
            completed=True,
        )
        await send_completion_callback(
            state.get("callback_url"),
            {
                "runId": state["run_id"],
                "documentId": state["document_id"],
                "projectId": state["project_id"],
                "status": "completed",
                "classification": state.get("classification"),
                "confidence": state.get("classification_confidence") or 0.9,
                "findingsCount": len(findings),
                "rulesRun": state.get("rules_run") or 42,
                "modelUsed": state.get("model_used"),
                "summary": state.get("agent_summary"),
            },
        )
    return patch
