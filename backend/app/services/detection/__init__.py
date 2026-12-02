"""Damage inspection backends, selected with DETECTOR_BACKEND:

* ``gemini`` (default) Google Gemini vision: identifies the device and finds damage on any
  phone, tablet, laptop, smartwatch or TV in one request. Free tier available.
* ``none``   disabled: inspections are refused (never reported as "no damage").

New backends implement `Detector.inspect` from `base.py`.
"""

from __future__ import annotations

from PIL import Image

from app.core.config import Settings
from app.core.errors import ServiceUnavailable
from app.services.detection.base import Detector, InspectionResult
from app.services.llm import LLMClient


class DisabledDetector:
    name = "none"

    def inspect(self, images: list[Image.Image], *, hint: str = "") -> InspectionResult:
        raise ServiceUnavailable("Damage detection is disabled on this server (DETECTOR_BACKEND=none).")


def build_detector(settings: Settings, llm: LLMClient | None = None) -> Detector:
    if settings.detector_backend == "gemini":
        from app.services.detection.gemini_detector import GeminiDetector

        return GeminiDetector(llm or LLMClient(settings))
    return DisabledDetector()
