from typing import Any, TypedDict


class AgentState(TypedDict, total=False):
    run_id: str
    run_code: str
    document_id: str
    document_version: int
    document_name: str
    document_type_hint: str | None
    mime_type: str
    project_id: str
    parcel_id: str | None
    storage_key: str
    checksum_sha256: str
    callback_url: str | None

    raw_bytes: bytes
    pages: list[dict[str, Any]]
    full_text: str
    classification: str | None
    classification_confidence: float
    extracted_fields: dict[str, Any]
    self_check_issues: list[dict[str, Any]]
    db_context: dict[str, Any]
    corridor_match_result: dict[str, Any]
    corridor_sync_response: dict[str, Any]
    findings: list[dict[str, Any]]
    rules_run: int
    model_used: str
    agent_summary: str
    started_at_ms: int
    error: str | None
