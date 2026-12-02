import asyncio
import hmac
import json
import traceback
from typing import AsyncGenerator
from fastapi import APIRouter, BackgroundTasks, Header, HTTPException, Request
from fastapi.responses import StreamingResponse
from app.agent.graph import run_agent_pipeline
from app.config import get_settings
from app.schemas.findings import RunAcceptedResponse, RunCreateRequest
from app.services.callback_client import sign_webhook_payload
from app.services.db_client import _connect_readonly, update_run_progress

router = APIRouter(prefix="/api/v1", tags=["ai-runs"])


def _verify_signature(raw_body: bytes, x_service_signature: str | None) -> None:
    secret = get_settings().internal_webhook_secret
    if not x_service_signature:
        raise HTTPException(status_code=401, detail="Missing X-Service-Signature header")
    expected = sign_webhook_payload(raw_body, secret)
    if not hmac.compare_digest(expected, x_service_signature):
        raise HTTPException(status_code=401, detail="Invalid X-Service-Signature")


async def _run_background(req: RunCreateRequest) -> None:
    print(f"[nlams.ai] Starting background run {req.runId} ({req.documentName})", flush=True)
    try:
        result = await run_agent_pipeline(
            {
                "run_id": req.runId,
                "run_code": req.runCode or req.runId[:8],
                "document_id": req.documentId,
                "document_version": req.documentVersion,
                "document_name": req.documentName,
                "document_type_hint": req.documentTypeHint,
                "mime_type": req.mimeType,
                "project_id": req.projectId,
                "parcel_id": req.parcelId,
                "storage_key": req.storageKey,
                "checksum_sha256": req.checksumSha256,
                "callback_url": req.callbackUrl,
            },
            persist=True,
        )
        print(
            f"[nlams.ai] Completed run {req.runId}: findings={len(result.get('findings') or [])}, model={result.get('model_used')}",
            flush=True,
        )
    except Exception as exc:
        traceback.print_exc()
        print(f"[nlams.ai] Failed run {req.runId}: {exc}", flush=True)
        update_run_progress(
            req.runId,
            status="failed",
            current_step="review",
            progress=100,
            error_message=str(exc),
            completed=True,
        )


@router.post("/runs", status_code=202, response_model=RunAcceptedResponse)
async def dispatch_run(
    request: Request,
    background_tasks: BackgroundTasks,
    x_service_signature: str | None = Header(default=None),
):
    raw_body = await request.body()
    _verify_signature(raw_body, x_service_signature)
    req = RunCreateRequest.model_validate_json(raw_body)
    background_tasks.add_task(_run_background, req)
    return RunAcceptedResponse(accepted=True, runId=req.runId, status="queued")


@router.get("/runs/{run_id}")
async def get_run_status(run_id: str):
    with _connect_readonly() as conn, conn.cursor() as cur:
        cur.execute(
            """
            SELECT id::text, code, document_id::text, project_id::text, status, current_step,
                   progress, classification, confidence::float8 AS confidence,
                   pages_processed, rules_run, processing_time_ms, model_used,
                   extracted_fields, agent_summary, error_message,
                   started_at::text, completed_at::text
            FROM ai_runs
            WHERE id::text = %s OR slug_id = %s OR code = %s
            LIMIT 1
            """,
            (run_id, run_id, run_id),
        )
        run = cur.fetchone()
        if not run:
            raise HTTPException(status_code=404, detail="AI run not found")

        cur.execute(
            """
            SELECT step_order, step_key, status, duration_ms, detail_json
            FROM ai_run_steps
            WHERE run_id::text = %s
            ORDER BY step_order ASC
            """,
            (run["id"],),
        )
        steps = [dict(r) for r in cur.fetchall()]
        return {"run": dict(run), "steps": steps}


@router.get("/runs/{run_id}/stream")
async def stream_run_status(run_id: str):
    async def event_gen() -> AsyncGenerator[str, None]:
        for _ in range(120):
            with _connect_readonly() as conn, conn.cursor() as cur:
                cur.execute(
                    "SELECT id::text, status, current_step, progress, error_message FROM ai_runs WHERE id::text = %s LIMIT 1",
                    (run_id,),
                )
                row = cur.fetchone()
            if not row:
                yield f"event: error\ndata: {json.dumps({'error': 'Run not found'})}\n\n"
                return
            yield f"data: {json.dumps(dict(row))}\n\n"
            if row["status"] in ("completed", "failed"):
                return
            await asyncio.sleep(0.5)

    return StreamingResponse(event_gen(), media_type="text/event-stream")
