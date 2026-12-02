from typing import Any
from app.schemas.state import AgentState
from app.services.llm_groq import run_vision_ocr_placeholder
from app.services.parser import parse_document_pages


def execute_parse(state: AgentState) -> dict[str, Any]:
    pages = parse_document_pages(
        state["raw_bytes"],
        state.get("mime_type") or "application/pdf",
        state.get("document_name") or "document.pdf",
    )
    for page in pages:
        if page.get("needs_ocr") and not page.get("text"):
            transcribed = run_vision_ocr_placeholder(page)
            if transcribed:
                page["text"] = transcribed
                page["char_count"] = len(transcribed)
                page["ocr_used"] = True

    full_text = "\n\n".join(p.get("text", "") for p in pages)
    return {"pages": pages, "full_text": full_text}
