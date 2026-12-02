"""Damage inspection with Google Gemini's vision model. No local model, no training.

One request per inspection covers every photo and returns, together:
  * what the device is (category, brand, model, launch year/price) and whether the photos
    show a real electronic device at all,
  * every visible defect with a bounding box, the surface it is on and a short note.
Combining these keeps usage within the free tier (Flash-Lite allows hundreds of requests a
day; see https://aistudio.google.com for your project's current limits).

Gemini returns boxes as [ymin, xmin, ymax, xmax] normalized to 0-1000.
"""

from __future__ import annotations

import logging
from typing import Any

from PIL import Image

from app.core.errors import ServiceUnavailable
from app.services.detection.base import DAMAGE_LABELS, SURFACES, InspectionResult, make_detection
from app.services.llm import LLMClient, LLMUnavailable

logger = logging.getLogger(__name__)

MAX_DEFECTS = 30

SYSTEM = """You are a meticulous inspector of used consumer electronics for a resale marketplace:
smartphones, tablets, laptops, smartwatches and TVs. You report only physical defects that are
clearly visible, and you never guess.

Not defects: reflections, glare, light streaks, dust specks, fingerprints, screen content or
wallpaper, a screen that is simply switched off, screen-protector edges, stickers, packaging,
the background or the seller's hand.

Defect labels:
- crack: broken or fractured glass, screen, back panel or housing (including spiderweb cracks)
- scratch: line-shaped surface abrasion that does not break the surface
- dent: deformation of the frame, corners or body
- stain: discolouration, residue, corrosion or wear marks on the surface
- screen_defect: problem on a switched-on display: dead pixels, lines, dark/bright patches,
  burn-in, backlight bleed (only when the display is on)
- broken_part: a missing or broken component: key, hinge, port, button, camera lens cover,
  TV stand or leg, strap lug

How to inspect: scan every photo systematically, region by region. Look closely at the corners
and edges of the device - drop damage usually starts there as a small shattered or chipped
spot with thin cracks spreading across the glass. Thin, faint lines on dark glass still count.

Extent of each defect, relative to the part it is on:
- minor: small and localised (a chip, a short crack, a light scratch)
- moderate: clearly visible, several lines or roughly 10-40% of that surface
- severe: covers most of the surface, shattered/spiderweb glass, or a part that is unusable

Boxes must tightly enclose each individual defect. Report separate defects separately, at most
30 in total. Confidence reflects how sure you are that it is a real defect, not a reflection."""

PROMPT = """Inspect these {count} photo(s) of one device listed for sale.{hint}
Return JSON exactly in this shape:
{{
  "is_electronic_device": bool,      // false if the photos do not show a phone, tablet, laptop, smartwatch or TV
  "device": {{
    "category": "smartphone" | "tablet" | "laptop" | "smartwatch" | "tv",
    "brand": str, "model": str,      // most specific model you can identify
    "release_year": int,             // global launch year of that model
    "launch_price_inr": number,      // India launch price of the base variant, INR
    "confidence": number,            // 0.0-1.0 that brand AND model are right
    "visual_evidence": str           // visible features used, e.g. camera layout, logo, ports
  }},
  "defects": [
    {{"photo": int,                   // 1-based photo number
     "label": "crack" | "scratch" | "dent" | "stain" | "screen_defect" | "broken_part",
     "surface": "screen" | "back" | "frame" | "keyboard" | "other",
     "box_2d": [ymin, xmin, ymax, xmax],   // 0-1000 within that photo
     "extent": "minor" | "moderate" | "severe",
     "confidence": number,           // 0.0-1.0
     "description": str}}            // under 15 words, e.g. "hairline crack from top-left corner"
  ]
}}
Use "defects": [] if the device looks undamaged."""


def _parse_defects(items: Any, count: int) -> list[dict[str, Any]]:
    detections: list[dict[str, Any]] = []
    if not isinstance(items, list):
        return detections
    for item in items[:MAX_DEFECTS]:
        if not isinstance(item, dict):
            continue
        try:
            photo = int(item.get("photo", 1)) - 1
            ymin, xmin, ymax, xmax = (float(v) / 1000 for v in item["box_2d"])
        except (KeyError, TypeError, ValueError):
            continue
        if not 0 <= photo < count:
            continue
        det = make_detection(
            label=str(item.get("label", "")),
            confidence=float(item.get("confidence", 0.6) or 0),
            x=min(xmin, xmax),
            y=min(ymin, ymax),
            w=abs(xmax - xmin),
            h=abs(ymax - ymin),
            image_index=photo,
            surface=str(item.get("surface", "")) if item.get("surface") in SURFACES else None,
            description=str(item.get("description", "")),
            extent=str(item.get("extent", "")),
        )
        if det:
            detections.append(det)
    return detections


class GeminiDetector:
    name = "gemini"
    attempts = 2  # a malformed reply is random; one retry almost always succeeds

    def __init__(self, llm: LLMClient) -> None:
        if llm.provider != "gemini":
            raise ServiceUnavailable(
                "Damage detection needs a Gemini API key. Create one for free at "
                "https://aistudio.google.com/apikey and set GEMINI_API_KEY in backend/.env.",
                code="detector_not_configured",
            )
        self.llm = llm

    def _ask(self, prompt: str, images: list[Image.Image]) -> Any:
        for attempt in range(1, self.attempts + 1):
            try:
                data = self.llm.generate_json(
                    system=SYSTEM, prompt=prompt, images=images, temperature=0.0, label_images=True
                )
            except LLMUnavailable as exc:
                if exc.quota_exhausted or attempt == self.attempts:
                    raise
                logger.warning("Gemini inspection attempt %d failed (%s); retrying", attempt, exc)
                continue
            if isinstance(data, dict):
                return data
            logger.warning(
                "Gemini inspection attempt %d returned %s instead of an object", attempt, type(data).__name__
            )
        raise LLMUnavailable("Gemini returned an unexpected response")

    def inspect(self, images: list[Image.Image], *, hint: str = "") -> InspectionResult:
        prompt = PROMPT.format(count=len(images), hint=f" The seller says it is: {hint}." if hint else "")
        try:
            data = self._ask(prompt, images)
        except LLMUnavailable as exc:
            if exc.quota_exhausted:
                raise ServiceUnavailable(
                    "Today's free AI inspection quota is used up. Try again later (quotas reset daily) "
                    "or enable billing on the Gemini API key.",
                    code="ai_quota_exhausted",
                ) from exc
            raise ServiceUnavailable("The AI inspection service is unavailable. Please try again.") from exc
        if not isinstance(data, dict):
            raise ServiceUnavailable("The AI inspection returned an unexpected response. Please try again.")

        device = data.get("device") if isinstance(data.get("device"), dict) else {}
        identification = {"is_electronic_device": data.get("is_electronic_device"), **device}
        detections = _parse_defects(data.get("defects"), len(images))
        logger.info("Gemini inspection: %d photo(s), %d defect(s)", len(images), len(detections))
        return {"identification": identification, "detections": detections}


__all__ = ["DAMAGE_LABELS", "GeminiDetector"]
