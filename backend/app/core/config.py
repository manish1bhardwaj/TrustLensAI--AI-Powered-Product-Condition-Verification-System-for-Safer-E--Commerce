"""Application settings, loaded from environment variables (and `.env` in development).

All configuration lives here so that the rest of the code base never calls `os.getenv`
directly. Settings are validated at startup: a misconfigured production deploy fails
fast instead of serving requests with insecure defaults.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]

DetectorBackend = Literal["gemini", "none"]
LLMProvider = Literal["gemini", "openai", "none"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # --- Runtime -----------------------------------------------------------------------
    environment: Literal["development", "test", "production"] = "development"
    log_level: str = "INFO"
    api_prefix: str = "/api/v1"

    # --- Database (PostgreSQL) -------------------------------------------------------------
    # e.g. postgresql://user:password@host:5432/trustlens  (add ?sslmode=require for most
    # managed providers). Both postgres:// and postgresql:// are accepted.
    database_url: str = ""
    db_pool_max_size: int = 5  # connections per worker process
    auto_migrate: bool = True  # apply backend/migrations/*.sql on startup

    # --- Auth ------------------------------------------------------------------------------
    secret_key: str = ""
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # --- HTTP ------------------------------------------------------------------------------
    backend_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:5173"
    # Comma-separated in the environment, e.g. CORS_ORIGINS=https://a.com,https://b.com
    cors_origins: Annotated[list[str], NoDecode] = Field(default_factory=list)

    # --- Uploads ---------------------------------------------------------------------------
    # Where photo files live. "auto" = in the database when DATABASE_URL is set (survives
    # restarts on hosts with temporary disks, e.g. Render free), otherwise on local disk.
    image_storage: Literal["auto", "disk", "database"] = "auto"
    upload_dir: Path = BACKEND_DIR / "uploads"
    max_upload_mb: int = 10
    max_images_per_inspection: int = 6
    min_image_side_px: int = 320

    # --- Damage detection (Gemini vision; no local model) -----------------------------------
    detector_backend: DetectorBackend = "gemini"

    # --- LLM (inspection, device identification, buyer chat) --------------------------------
    llm_provider: LLMProvider = "none"
    gemini_api_key: str = ""
    # "-latest" aliases always point at Google's current Flash / Flash-Lite models.
    gemini_model: str = "gemini-flash-latest"
    # Tried in order when the previous model is over its (free-tier) quota or unavailable.
    gemini_fallback_models: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["gemini-flash-lite-latest", "gemini-2.5-flash"]
    )
    gemini_max_image_side: int = 2048  # higher = finer scratches and small corner cracks, more tokens
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    llm_timeout_seconds: float = 45.0

    # --- Fraud detection -------------------------------------------------------------------
    duplicate_hash_max_distance: int = 6  # Hamming distance on 64-bit pHash

    @field_validator("cors_origins", "gemini_fallback_models", mode="before")
    @classmethod
    def _split_csv(cls, value: object) -> object:
        if isinstance(value, str):
            return [o.strip() for o in value.split(",") if o.strip()]
        return value

    @model_validator(mode="after")
    def _validate(self) -> Settings:
        if self.environment == "production":
            if len(self.secret_key) < 32:
                raise ValueError("SECRET_KEY must be set to a random string of at least 32 characters in production")
            if not self.database_url:
                raise ValueError("DATABASE_URL is required in production")
        elif not self.secret_key:
            # Development convenience only. Tokens become invalid on every restart.
            import secrets

            self.secret_key = secrets.token_urlsafe(48)

        # Infer the LLM provider from whichever key is present when not set explicitly.
        if self.llm_provider == "none":
            if self.gemini_api_key:
                self.llm_provider = "gemini"
            elif self._looks_like_openai_key(self.openai_api_key):
                self.llm_provider = "openai"

        self.upload_dir.mkdir(parents=True, exist_ok=True)
        return self

    @staticmethod
    def _looks_like_openai_key(key: str) -> bool:
        return key.startswith("sk-") and len(key) >= 40

    @property
    def allowed_origins(self) -> list[str]:
        # Browsers send the origin without a trailing slash; tolerate one in the settings.
        origins = {o.strip().rstrip("/") for o in (self.frontend_url, *self.cors_origins)}
        if self.environment != "production":
            origins |= {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173"}
        return sorted(o for o in origins if o)

    @property
    def images_in_database(self) -> bool:
        return self.image_storage == "database" or (self.image_storage == "auto" and bool(self.database_url))

    @property
    def llm_enabled(self) -> bool:
        return self.llm_provider != "none"


@lru_cache
def get_settings() -> Settings:
    return Settings()
