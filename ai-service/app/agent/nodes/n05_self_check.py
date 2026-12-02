from typing import Any
from app.schemas.state import AgentState


def execute_self_check(state: AgentState) -> dict[str, Any]:
    pages = state.get("pages") or []
    issues: list[dict[str, Any]] = []

    low_text_pages = [p["page_num"] for p in pages if int(p.get("char_count", 0)) < 40 and not p.get("ocr_used")]
    if low_text_pages and len(low_text_pages) == len(pages):
        issues.append(
            {
                "kind": "low_text_scanned",
                "page": low_text_pages[0],
                "message": f"Pages {low_text_pages} contain very little machine-readable text.",
            }
        )

    extracted = state.get("extracted_fields") or {}
    if extracted.get("missing_annexure_notes"):
        issues.append({"kind": "missing_annexure", "details": extracted["missing_annexure_notes"]})
    if extracted.get("unsigned_markers"):
        issues.append({"kind": "unsigned_marker", "details": extracted["unsigned_markers"]})

    return {"self_check_issues": issues}
