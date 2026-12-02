from typing import Any
from app.schemas.state import AgentState
from app.services.llm_groq import run_classification


def execute_classify(state: AgentState) -> dict[str, Any]:
    doc_type, confidence, rationale, model_used = run_classification(
        state.get("full_text", ""),
        state.get("document_name", ""),
        state.get("document_type_hint"),
    )
    return {
        "classification": doc_type,
        "classification_confidence": confidence,
        "model_used": model_used,
        "agent_summary": rationale,
    }
