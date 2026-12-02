"""Inspector interface shared by damage-detection backends.

A detection is a plain dict so it can be stored as JSON without conversion:
    {
      "label": "crack" | "scratch" | "dent" | "stain" | "screen_defect" | "broken_part",
      "confidence": 0.0-1.0,
      "box": {"x": .., "y": .., "w": .., "h": ..},   # normalized to the photo, top-left origin
      "area_pct": 0-100,                            # box area as % of the photo
      "image_index": int,                           # 0-based photo index
      "surface": "screen" | "back" | "frame" | "keyboard" | "other" | None,
      "extent": "minor" | "moderate" | "severe" | None,
      "description": str | None,                    # inspector's short observation
    }
"""

from __future__ import annotations

from typing import Any, Protocol, TypedDict

from PIL import Image

DAMAGE_LABELS = ("crack", "scratch", "dent", "stain", "screen_defect", "broken_part")
SURFACES = ("screen", "back", "frame", "keyboard", "other")
EXTENTS = ("minor", "moderate", "severe")

# Minimum confidence per class. Cracks need more certainty: glare and reflections on glossy
# glass are the most common false positive.
CLASS_CONF_THRESHOLDS: dict[str, float] = {
    "crack": 0.55,
    "scratch": 0.45,
    "dent": 0.45,
    "stain": 0.45,
    "screen_defect": 0.5,
    "broken_part": 0.5,
}
DEFAULT_CONF_THRESHOLD = 0.5


class InspectionResult(TypedDict):
    identification: dict[str, Any] | None  # what device the photos show, if the backend can tell
    detections: list[dict[str, Any]]


class Detector(Protocol):
    name: str

    def inspect(self, images: list[Image.Image], *, hint: str = "") -> InspectionResult: ...


def make_detection(
    *,
    label: str,
    confidence: float,
    x: float,
    y: float,
    w: float,
    h: float,
    image_index: int,
    surface: str | None = None,
    description: str | None = None,
    extent: str | None = None,
) -> dict[str, Any] | None:
    """Build a normalized detection, clipping the box and applying class thresholds."""
    label = label.lower().strip().replace(" ", "_")
    if label not in DAMAGE_LABELS:
        return None
    # Backends may hand over numpy scalars or strings; convert so results are JSON-serializable.
    confidence, x, y, w, h = (float(v) for v in (confidence, x, y, w, h))
    if confidence < CLASS_CONF_THRESHOLDS.get(label, DEFAULT_CONF_THRESHOLD):
        return None
    x1, y1 = max(0.0, x), max(0.0, y)
    x2, y2 = min(1.0, x + w), min(1.0, y + h)
    if x2 <= x1 or y2 <= y1:
        return None
    bw, bh = x2 - x1, y2 - y1
    surface = surface if surface in SURFACES else None
    return {
        "label": label,
        "confidence": round(confidence, 4),
        "box": {"x": round(x1, 4), "y": round(y1, 4), "w": round(bw, 4), "h": round(bh, 4)},
        "area_pct": round(bw * bh * 100, 2),
        "image_index": int(image_index),
        "surface": surface,
        "extent": extent if extent in EXTENTS else None,
        "description": (description or "").strip()[:200] or None,
    }
