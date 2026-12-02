import hashlib
from pathlib import Path
import boto3
from botocore.client import Config
from app.config import get_settings


def _resolve_safe_local_path(key: str) -> Path:
    settings = get_settings()
    root = settings.resolved_local_storage_dir.resolve()
    normalized = key.lstrip("/")
    target = (root / normalized).resolve()
    if not target.is_relative_to(root):
        raise ValueError(f"Unsafe local storage key rejected: {key}")
    return target


def download_object_bytes(storage_key: str) -> bytes:
    """Download document bytes from configured local disk store or S3/RustFS."""
    settings = get_settings()
    if settings.storage_driver != "s3":
        target = _resolve_safe_local_path(storage_key)
        if not target.exists():
            raise FileNotFoundError(f"Document object missing in local store: {target}")
        return target.read_bytes()

    s3 = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint,
        region_name=settings.s3_region,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key,
        config=Config(signature_version="s3v4", s3={"addressing_style": "path"}),
    )
    resp = s3.get_object(Bucket=settings.s3_bucket, Key=storage_key)
    return resp["Body"].read()


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()
