import hashlib
import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from app.agent.graph import run_agent_pipeline
from app.config import get_settings
from app.main import app
from app.services.callback_client import sign_webhook_payload

DOCS_DIR = Path(__file__).resolve().parent.parent.parent / "seed-assets" / "documents"


@pytest.mark.asyncio
async def test_langgraph_pipeline_e2e_survey_report():
    pdf_path = DOCS_DIR / "Survey_Report_Bhuwana.pdf"
    raw = pdf_path.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()

    result = await run_agent_pipeline(
        {
            "run_id": "test-run-001",
            "run_code": "AIRUN-TST",
            "document_id": "doc_02",
            "document_version": 1,
            "document_name": pdf_path.name,
            "mime_type": "application/pdf",
            "project_id": "prj_01",
            "parcel_id": None,
            "storage_key": "test",
            "checksum_sha256": digest,
            "raw_bytes": raw,
            "db_context": {
                "project": {"id": "prj_01", "total_area_acres": 842.6},
                "parcels": [
                    {
                        "id": "pcl_001",
                        "code": "PCL-001",
                        "area_acres": 4.4,
                        "gis_calculated_acres": 24.6737,
                    }
                ],
                "baseline": {},
                "siblings": [],
            },
        },
        persist=False,
    )

    assert result["classification"] == "survey_report"
    assert result["rules_run"] == 42
    assert any(f["type"] == "database_mismatch" and "PCL-001" in f["title"] for f in result["findings"])


def test_fastapi_health_and_hmac_signature_enforcement(monkeypatch):
    monkeypatch.setattr("app.api.routes_runs.update_run_progress", lambda *a, **kw: None)

    def _noop_task(req):
        return None

    monkeypatch.setattr("app.api.routes_runs._run_background", _noop_task)

    client = TestClient(app)
    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json()["database"] == "up"

    payload = {
        "runId": "00000000-0000-0000-0000-000000000001",
        "documentId": "00000000-0000-0000-0000-000000000002",
        "documentName": "test.pdf",
        "projectId": "00000000-0000-0000-0000-000000000003",
        "storageKey": "projects/p/d/v1_test.pdf",
        "checksumSha256": "abc",
    }
    raw_bytes = json.dumps(payload).encode("utf-8")

    # Missing signature rejected
    unauth = client.post("/api/v1/runs", content=raw_bytes, headers={"Content-Type": "application/json"})
    assert unauth.status_code == 401

    # Valid HMAC accepted
    sig = sign_webhook_payload(raw_bytes, get_settings().internal_webhook_secret)
    ok = client.post(
        "/api/v1/runs",
        content=raw_bytes,
        headers={"Content-Type": "application/json", "X-Service-Signature": sig},
    )
    assert ok.status_code == 202
    assert ok.json()["accepted"] is True
