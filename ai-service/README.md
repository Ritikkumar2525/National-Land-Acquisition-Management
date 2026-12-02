# NLAMS Python AI Agent Service

FastAPI + LangGraph + Groq API agentic pipeline executing a 9-step audit workflow (`upload -> parse -> classify -> extract -> self_check -> investigate -> compare -> findings -> review`) on land acquisition documents.

## Quickstart
```bash
cd ai-service
uv sync --extra dev
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

## Tests
```bash
cd ai-service
uv run pytest
```
