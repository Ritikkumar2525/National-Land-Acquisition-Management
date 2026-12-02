from typing import Any
from app.schemas.state import AgentState
from app.services.db_client import persist_findings_and_doc_status


def execute_findings(state: AgentState, *, persist: bool = True) -> dict[str, Any]:
    findings = state.get("findings") or []

    if persist:
        persist_findings_and_doc_status(
            state["run_id"],
            state["document_id"],
            state["project_id"],
            state.get("parcel_id"),
            findings,
        )

    return {}
