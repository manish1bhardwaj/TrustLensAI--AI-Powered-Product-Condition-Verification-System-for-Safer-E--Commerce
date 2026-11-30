from pydantic import BaseModel
from typing import List, Optional, Any, Dict
from datetime import datetime


class DetectionItem(BaseModel):
    label: str
    confidence: float
    bbox: List[float]
    area_pct: Optional[float] = None
    image_index: Optional[int] = 0
    image_url: Optional[str] = None
    is_damage: Optional[bool] = True


class AnalyzeRequest(BaseModel):
    image_urls: List[str]
    base_price: Optional[float] = 45000.0
    brand: Optional[str] = None
    model: Optional[str] = None
    device_type: Optional[str] = "Smartphones"
    cosmetic_notes: Optional[str] = None


class AuthenticityAudit(BaseModel):
    passed: bool
    domain_confidence: float
    device_type_verified: bool
    moire_score: float
    screen_on_screen: bool
    ela_score: float
    tampering_detected: bool
    exif_verified: bool
    camera_model: Optional[str] = None
    software_detected: Optional[str] = None
    perceptual_hash: str
    warnings: Optional[List[str]] = []


class AnalyzeResponse(BaseModel):
    id: int
    image_urls: List[str]
    detections: List[Any]
    severity: int
    recommended_price: float
    explanation: str
    grade: Optional[str] = None
    valuation: Optional[Dict[str, Any]] = None
    authenticity_audit: Optional[Dict[str, Any]] = None
    device_spec: Optional[Dict[str, Any]] = None
    confidence_score: Optional[int] = None
    created_at: Optional[datetime] = None


class ReportResponse(BaseModel):
    id: int
    user_id: int
    base_price: float
    severity: int
    recommended_price: float
    explanation: str
    image_urls: List[Any]
    detections: List[Any]
    grade: Optional[str] = None
    valuation: Optional[Dict[str, Any]] = None
    authenticity_audit: Optional[Dict[str, Any]] = None
    device_spec: Optional[Dict[str, Any]] = None
    confidence_score: Optional[int] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
