from typing import Any
from app.schemas.state import AgentState
from app.services.llm_groq import run_structured_extraction


def execute_extract(state: AgentState) -> dict[str, Any]:
    extracted, model_used = run_structured_extraction(
        state.get("pages", []),
        state.get("classification") or "other",
        state.get("document_name") or "document.pdf",
    )
    return {"extracted_fields": extracted, "model_used": model_used}
