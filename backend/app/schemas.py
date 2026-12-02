"""Request/response models. Requests are strictly validated; responses document the API."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

Category = Literal["smartphone", "tablet", "laptop", "smartwatch", "tv"]
DeclaredCondition = Literal["like_new", "excellent", "good", "fair", "poor"]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# --- Auth --------------------------------------------------------------------------------
class SignupRequest(_Strict):
    name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("password")
    @classmethod
    def _strength(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password must contain letters and numbers")
        return v


class LoginRequest(_Strict):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(_Strict):
    refresh_token: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    role: str
    created_at: datetime | None = None


# --- Uploads -----------------------------------------------------------------------------
class UploadedImage(BaseModel):
    key: str
    url: str


class UploadResponse(BaseModel):
    images: list[UploadedImage]


# --- Catalog -----------------------------------------------------------------------------
class CatalogDeviceOut(BaseModel):
    id: str
    brand: str
    model: str
    display_name: str
    category: str
    release_year: int
    launch_price: float
    tier: str


class MarketEstimate(BaseModel):
    launch_price: float
    release_year: int
    age_years: int
    support_years: int
    years_unsupported: int
    mint_value: float


# --- Inspections -------------------------------------------------------------------------
class InspectionCreate(_Strict):
    image_keys: list[str] = Field(min_length=1, max_length=6)
    catalog_id: str | None = Field(default=None, max_length=120)
    brand: str | None = Field(default=None, max_length=60)
    model: str | None = Field(default=None, max_length=80)
    category: Category | None = None
    release_year: int | None = Field(default=None, ge=1995, le=2100)
    launch_price: float | None = Field(default=None, gt=0, le=1_000_000)
    market_price: float | None = Field(
        default=None, gt=0, le=1_000_000, description="Optional: known current price of a mint unit"
    )
    declared_condition: DeclaredCondition | None = None
    notes: str | None = Field(default=None, max_length=1000)


class ReportView(BaseModel):
    """Full inspection report. Nested sections are documented in the README."""

    id: int
    public_id: str | None = None
    created_at: datetime | None = None
    legacy: bool = False
    images: list[dict[str, Any]]
    device: dict[str, Any] | None = None
    condition: dict[str, Any]
    valuation: dict[str, Any]
    authenticity: dict[str, Any] | None = None
    disclosure: dict[str, Any] | None = None
    explanation: dict[str, Any]
    declared_condition: str | None = None
    notes: str | None = None
    detector: str | None = None
    seller: dict[str, Any] | None = None
    disputes: list[dict[str, Any]] | None = None


class ReportSummary(BaseModel):
    id: int
    public_id: str | None = None
    created_at: datetime | None = None
    device_name: str
    grade: str
    grade_label: str
    severity: int
    recommended_price: float | None
    authenticity_status: str | None
    thumbnail: str | None
    legacy: bool = False


class ReportPage(BaseModel):
    items: list[ReportSummary]
    total: int
    limit: int
    offset: int


# --- Chat / disputes / trust ------------------------------------------------------------
class ChatRequest(_Strict):
    question: str = Field(min_length=2, max_length=500)


class ChatResponse(BaseModel):
    answer: str
    source: Literal["ai", "rules"]


class DisputeCreate(_Strict):
    reason: str = Field(min_length=10, max_length=1000)
    image_keys: list[str] = Field(min_length=1, max_length=6)


class DisputeOut(BaseModel):
    id: int
    report_id: int
    reason: str
    verdict: str
    created_at: datetime | None = None
    analysis: dict[str, Any]
    images: list[str]


class TrustOut(BaseModel):
    score: int
    level: str
    label: str
    provisional: bool
    inspections: int
    factors: list[dict[str, Any]]
