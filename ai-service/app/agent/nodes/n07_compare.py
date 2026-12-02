from typing import Any
from app.schemas.state import AgentState
from app.services.rule_engine import evaluate_all_rules


def execute_compare(state: AgentState) -> dict[str, Any]:
    corridor_match = state.get("corridor_match_result") or {}
    findings, rules_run = evaluate_all_rules(
        document_name=state.get("document_name") or "document.pdf",
        classification=state.get("classification") or "other",
        confidence=float(state.get("classification_confidence") or 0.9),
        extracted=state.get("extracted_fields") or {},
        self_check_issues=state.get("self_check_issues") or [],
        db_context=state.get("db_context") or {},
        corridor_match=corridor_match,
    )
    matched_plots = len(corridor_match.get("matchedParcels") or [])
    matched_owners = len(corridor_match.get("deduplicatedStakeholders") or [])
    spatial_note = (
        f" Synced {matched_plots} cadastral parcel(s) and {matched_owners} landowner(s) from data/."
        if corridor_match.get("hasPolygon")
        else ""
    )
    summary = (
        f"Audited {len(state.get('pages') or [])} pages across {rules_run} verification rules; "
        f"identified {len(findings)} finding(s).{spatial_note}"
    )
    return {
        "findings": findings,
        "rules_run": rules_run,
        "agent_summary": summary,
    }
