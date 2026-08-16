"""Runtime settings for Smart Documents Hub.

Environment variable names and meanings are catalogued in docs/VARIABLES.md.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    """Process configuration loaded from the environment and optional root .env file."""

    model_config = SettingsConfigDict(env_file=str(ROOT.parent.parent / ".env"), extra="ignore")

    app_name: str = Field(default="Smart Documents Hub", description="Product title returned by /health and OpenAPI.")
    secret_key: str = Field(
        default="change-me-in-production-use-a-long-random-string",
        description="HMAC key for JWTs and Fernet wrapping of Groq keys. Must be changed on shared deploys.",
    )
    access_token_expire_minutes: int = Field(
        default=60 * 24 * 7,
        description="JWT lifetime in minutes. Default 10080 (seven days).",
    )
    algorithm: str = Field(default="HS256", description="JWT signing algorithm.")
    demo_seed: bool = Field(default=True, description="When true, create demo@example.com on API startup if missing.")

    database_url: str = Field(
        default="sqlite:///./data/smartdocs.db",
        description="SQLAlchemy URL. SQLite locally; PostgreSQL in Docker Compose.",
    )
    redis_url: str = Field(default="redis://localhost:6379/0", description="Redis URL for the smartdocs:jobs list.")
    storage_dir: str = Field(default="./data/storage", description="Root directory for original and output blobs.")
    max_upload_mb: int = Field(default=50, description="Per-file upload cap in mebibytes.")
    cors_origins: str = Field(
        default=(
            "http://localhost:3000,http://127.0.0.1:3000,"
            "http://localhost:8081,http://localhost:19006"
        ),
        description="Comma-separated browser origins. A localhost/LAN regex is also enabled in main.py.",
    )

    ocr_provider: str = Field(
        default="auto",
        description="OCR engine: auto (Tesseract if present else RapidOCR), tesseract, or rapidocr.",
    )
    ocr_languages: str = Field(default="eng", description="Tesseract language packs, default English.")
    worker_queue: bool = Field(
        default=False,
        description="When true and Redis is reachable, push jobs to Redis instead of processing in-request.",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    @property
    def storage_path(self) -> Path:
        path = Path(self.storage_dir)
        if not path.is_absolute():
            path = ROOT / path
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def sqlite_path(self) -> Path:
        data_dir = ROOT / "data"
        data_dir.mkdir(parents=True, exist_ok=True)
        return data_dir


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    settings.storage_path
    settings.sqlite_path
    return settings
