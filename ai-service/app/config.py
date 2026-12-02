from pathlib import Path
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


_SERVICE_ROOT = Path(__file__).resolve().parent.parent
_REPO_ROOT = _SERVICE_ROOT.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(_REPO_ROOT / ".env"), str(_SERVICE_ROOT / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = "postgresql://nlams:nlams_dev_password@localhost:5432/nlams"
    ai_readonly_database_url: str = "postgresql://nlams:nlams_dev_password@localhost:5432/nlams"

    storage_driver: str = "local"
    local_storage_dir: str = ".nlams-storage"
    s3_endpoint: str = "http://localhost:9000"
    s3_region: str = "ap-south-1"
    s3_bucket: str = "nlams-documents"
    s3_access_key: str = "nlams_minio"
    s3_secret_key: str = "nlams_minio_secret"

    next_app_url: str = "http://localhost:3000"
    app_public_url: str = "https://nlams.hexx.in"
    internal_webhook_secret: str = "nlams_dev_hmac_secret_change_me"

    groq_api_key: str = ""
    groq_text_model: str = "openai/gpt-oss-120b"
    groq_fast_model: str = "openai/gpt-oss-20b"
    groq_vision_model: str = "meta-llama/llama-4-scout-17b-16e-instruct"

    @property
    def resolved_local_storage_dir(self) -> Path:
        raw = Path(self.local_storage_dir)
        if raw.is_absolute():
            return raw
        repo_candidate = (_REPO_ROOT / raw).resolve()
        if repo_candidate.exists():
            return repo_candidate
        cwd_candidate = Path.cwd() / raw
        if cwd_candidate.exists():
            return cwd_candidate.resolve()
        return repo_candidate


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
