from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes_runs import router as runs_router
from app.config import get_settings
from app.services.db_client import _connect_readonly

app = FastAPI(
    title="NLAMS Agentic AI Service",
    version="0.1.0",
    description="LangGraph + Groq document & GIS verification backend for NLAMS",
)

settings = get_settings()
allowed_origins = list(
    dict.fromkeys(
        origin
        for origin in [
            settings.next_app_url,
            settings.app_public_url,
            "https://nlams.hexx.in",
            "http://nlams.hexx.in",
            "http://web:3000",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
        if origin
    )
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(runs_router)


@app.get("/health")
def health():
    db_ok = False
    try:
        with _connect_readonly() as conn, conn.cursor() as cur:
            cur.execute("SELECT 1")
            db_ok = True
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "database": "up" if db_ok else "down",
        "storageDriver": settings.storage_driver,
        "groqConfigured": bool(settings.groq_api_key.strip() and not settings.groq_api_key.startswith("gsk_replace")),
        "models": {
            "text": settings.groq_text_model,
            "fast": settings.groq_fast_model,
            "vision": settings.groq_vision_model,
        },
    }
