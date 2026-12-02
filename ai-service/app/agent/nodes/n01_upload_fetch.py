from typing import Any
from app.schemas.state import AgentState
from app.services.storage_client import download_object_bytes, sha256_hex


def execute_upload_fetch(state: AgentState) -> dict[str, Any]:
    raw = state.get("raw_bytes")
    if raw is None:
        raw = download_object_bytes(state["storage_key"])

    computed_sha = sha256_hex(raw)
    expected_sha = state.get("checksum_sha256")
    if expected_sha and computed_sha != expected_sha:
        raise ValueError(f"Checksum mismatch for {state['storage_key']}: expected {expected_sha}, got {computed_sha}")

    return {"raw_bytes": raw}
