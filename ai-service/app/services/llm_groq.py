from typing import Any
from langchain_groq import ChatGroq
from pydantic import SecretStr
from app.config import get_settings
from app.schemas.extraction import ClassificationOutput, ExtractedDocumentData
from app.services.parser import classify_deterministic, extract_structured_fields_deterministic


def _has_live_groq_key() -> bool:
    key = get_settings().groq_api_key.strip()
    return bool(key and not key.startswith("gsk_replace") and len(key) > 15)


def _model_candidates(primary: str, fallbacks: list[str]) -> list[str]:
    seen: list[str] = []
    for m in [primary, *fallbacks]:
        if m and m not in seen:
            seen.append(m)
    return seen


def run_classification(full_text: str, filename: str, hint: str | None = None) -> tuple[str, float, str, str]:
    """Classify document with Groq ChatGroq (fast model) or deterministic classifier fallback."""
    if _has_live_groq_key():
        settings = get_settings()
        excerpt = full_text[:6000]
        prompt = (
            "Classify this Indian land acquisition document into one of: "
            "land_acquisition_proposal, survey_report, land_record, compensation_document, "
            "approval_document, rr_document, possession_document, other.\n\n"
            f"Filename: {filename}\nText:\n{excerpt}"
        )
        for model_id in _model_candidates(settings.groq_fast_model, ["openai/gpt-oss-20b", "openai/gpt-oss-120b"]):
            try:
                llm = ChatGroq(
                    api_key=SecretStr(settings.groq_api_key),
                    model=model_id,
                    temperature=0,
                    max_retries=1,
                    timeout=10.0,
                )
                structured = llm.with_structured_output(ClassificationOutput)
                out = structured.invoke(prompt)
                if isinstance(out, ClassificationOutput):
                    return (out.document_type, float(out.confidence), out.rationale, model_id)
            except Exception as exc:
                print(f"[llm_groq] classify fallback from {model_id}: {type(exc).__name__}: {str(exc)[:120]}", flush=True)

    doc_type, conf, rationale = classify_deterministic(full_text, filename, hint)
    return (doc_type, conf, rationale, "nlams-deterministic-classifier")


def run_structured_extraction(
    pages: list[dict[str, Any]],
    doc_type: str,
    filename: str,
) -> tuple[dict[str, Any], str]:
    """Extract entities using Groq ChatGroq structured output merged with grounded deterministic parse."""
    det = extract_structured_fields_deterministic(pages)
    det_dump = det.model_dump()

    if _has_live_groq_key():
        settings = get_settings()
        joined = "\n\n".join(
            f"--- Page {p['page_num']} ---\n{p.get('text', '')[:3000]}" for p in pages[:12]
        )
        prompt = (
            f"You are an NLAMS land acquisition legal auditor. Extract structured figures, parcel claims, "
            f"owner names, compensation values, referenced annexures, and missing signature warnings from this {doc_type} "
            f"named {filename}. Include exact verbatim quotes and page numbers when possible.\n\n{joined[:16000]}"
        )
        for model_id in _model_candidates(settings.groq_text_model, ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]):
            try:
                llm = ChatGroq(
                    api_key=SecretStr(settings.groq_api_key),
                    model=model_id,
                    temperature=0,
                    max_retries=1,
                    timeout=14.0,
                )
                structured = llm.with_structured_output(ExtractedDocumentData)
                llm_out = structured.invoke(prompt)
                if isinstance(llm_out, ExtractedDocumentData):
                    merged = llm_out.model_dump()
                    for k, v in det_dump.items():
                        if not merged.get(k) and v:
                            merged[k] = v
                    # Preserve page numbers and verbatim quotes per parcel claim from deterministic extraction
                    det_parcels = {
                        str(pc.get("parcel_code", "")).upper(): pc
                        for pc in (det_dump.get("parcel_claims") or [])
                        if pc.get("parcel_code")
                    }
                    for claim in merged.get("parcel_claims") or []:
                        det_match = det_parcels.get(str(claim.get("parcel_code", "")).upper())
                        if det_match:
                            if not claim.get("page") and det_match.get("page"):
                                claim["page"] = det_match["page"]
                            if not claim.get("quote") and det_match.get("quote"):
                                claim["quote"] = det_match["quote"]
                    if len(det_dump.get("corridor_vertices") or []) >= 3:
                        merged["corridor_vertices"] = det_dump["corridor_vertices"]
                    if det_dump.get("claimed_corridor_area_acres") and not merged.get("claimed_corridor_area_acres"):
                        merged["claimed_corridor_area_acres"] = det_dump["claimed_corridor_area_acres"]
                    return merged, model_id
            except Exception as exc:
                print(f"[llm_groq] extract fallback from {model_id}: {type(exc).__name__}: {str(exc)[:120]}", flush=True)

    return det_dump, "nlams-deterministic-extractor"


def run_vision_ocr_placeholder(page: dict[str, Any]) -> str:
    """Invoke Groq Vision OCR when an image upload is supplied and Groq key is configured."""
    if not _has_live_groq_key():
        return page.get("text", "")
    # Hook ready for scanned PDF rasterization / uploaded PNG/JPG transcription using settings.groq_vision_model
    return page.get("text", "")
