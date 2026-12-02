import time
from typing import Any, Callable
from app.schemas.state import AgentState
from app.services.db_client import update_run_progress, upsert_run_step


def run_node_with_telemetry(
    *,
    step_order: int,
    step_key: str,
    run_status: str,
    progress: int,
    state: AgentState,
    fn: Callable[[AgentState], dict[str, Any]],
    persist: bool = True,
) -> dict[str, Any]:
    """Execute one LangGraph step while recording DB status and duration telemetry."""
    run_id = state["run_id"]
    t0 = time.monotonic()

    if persist:
        upsert_run_step(run_id, step_order, step_key, "running")
        update_run_progress(run_id, status=run_status, current_step=step_key, progress=progress)

    try:
        patch = fn(state)
    except Exception as exc:
        duration_ms = int((time.monotonic() - t0) * 1000)
        if persist:
            upsert_run_step(run_id, step_order, step_key, "failed", duration_ms, {"error": str(exc)})
            update_run_progress(
                run_id,
                status="failed",
                current_step=step_key,
                progress=progress,
                error_message=str(exc),
                completed=True,
            )
        raise

    duration_ms = int((time.monotonic() - t0) * 1000)
    if persist:
        upsert_run_step(run_id, step_order, step_key, "completed", duration_ms, {"step": step_key})
        update_run_progress(
            run_id,
            status=run_status,
            current_step=step_key,
            progress=progress,
            classification=patch.get("classification"),
            confidence=patch.get("classification_confidence"),
            pages_processed=len(patch["pages"]) if "pages" in patch else None,
            rules_run=patch.get("rules_run"),
            model_used=patch.get("model_used"),
            extracted_fields=patch.get("extracted_fields"),
            agent_summary=patch.get("agent_summary"),
        )
    return patch
