"""Damage severity scoring (0-10), condition grading and per-defect impact classification.

Inputs are detector outputs with *normalized* boxes (x, y, w, h in 0..1 of the photo).
The score combines, per defect:
  * class weight        – a crack matters more than a stain
  * effective area      – long thin defects (hairline cracks, scratches) cover only a
                          fraction of their bounding box, so the box area is corrected
  * location multiplier – defects in the middle of the photo (usually the display) matter
                          more than ones at the edges/frame
Multiple photos often show the same defect from different angles, so the worst photo
counts fully and the others count at half weight.
"""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Any

CLASS_WEIGHTS: dict[str, float] = {
    "crack": 1.0,
    "screen_defect": 0.9,
    "broken_part": 0.8,
    "dent": 0.7,
    "scratch": 0.6,
    "stain": 0.35,
}
# Defects that can stop the device working properly (vs. appearance only).
FUNCTIONAL_RISK_CLASSES = {"crack", "screen_defect", "broken_part"}
NON_DAMAGE_CLASSES = {"good"}

# Cracked glass, a faulty display or a broken part is at best "Fair" under common
# refurbished-grading standards.
MIN_SEVERITY_WITH_CRACK = 5

# Minimum overall severity implied by the inspector's judgement of a defect's extent. Box
# area alone underrates damage because the device fills only part of a photo.
EXTENT_FLOOR: dict[str, dict[str, int]] = {
    "crack": {"minor": 5, "moderate": 6, "severe": 8},
    "screen_defect": {"minor": 5, "moderate": 6, "severe": 8},
    "broken_part": {"minor": 5, "moderate": 6, "severe": 7},
    "dent": {"minor": 1, "moderate": 3, "severe": 5},
    "scratch": {"minor": 1, "moderate": 3, "severe": 5},
    "stain": {"minor": 1, "moderate": 2, "severe": 3},
}


def _extent_floor(dets: list[dict[str, Any]]) -> int:
    return max((EXTENT_FLOOR.get(d.get("label", ""), {}).get(d.get("extent") or "", 0) for d in dets), default=0)


# Where the inspector says a defect is -> (readable location, severity multiplier).
SURFACE_LOCATIONS = {
    "screen": ("screen", 1.8),
    "keyboard": ("keyboard area", 1.3),
    "back": ("back", 1.0),
    "frame": ("frame or edge", 0.8),
}

GRADES = [
    # (max severity, grade, label, summary)
    (0, "A+", "Like new", "No visible defects were found in the photos."),
    (2, "A", "Excellent", "Only minor cosmetic wear. Does not affect daily use."),
    (4, "B", "Good", "Visible cosmetic wear. Works normally; appearance is affected."),
    (7, "C", "Fair", "Noticeable damage. Some parts may need repair or replacement."),
    (10, "D", "Poor", "Major damage. Repair needed before regular use; priced near parts value."),
]

# Highest severity a seller's declared condition is consistent with.
DECLARED_CONDITION_MAX_SEVERITY = {"like_new": 1, "excellent": 2, "good": 4, "fair": 7, "poor": 10}
DISCLOSURE_TOLERANCE = 1  # allow for model noise before calling a listing under-disclosed


def is_damage(det: dict[str, Any]) -> bool:
    return det.get("label", "").lower() not in NON_DAMAGE_CLASSES


def effective_area_pct(det: dict[str, Any]) -> float:
    box = det.get("box") or {}
    w, h = float(box.get("w", 0.0)), float(box.get("h", 0.0))
    area_pct = float(det.get("area_pct", w * h * 100))
    label = det.get("label", "").lower()
    if label in ("crack", "scratch") and w > 0 and h > 0:
        aspect = min(w, h) / max(w, h)
        if aspect < 0.35:  # elongated, e.g. a hairline crack along one axis
            return area_pct * max(0.2, aspect * 1.5)
        if area_pct > 30.0:  # a diagonal crack produces a large, mostly empty box
            return area_pct * 0.45
        return area_pct * 0.75
    return area_pct


def location_of(box: dict[str, Any], surface: str | None = None) -> tuple[str, float]:
    """Return a human-readable location and a severity multiplier.

    Uses the surface reported by the inspector when available, else the position in the photo.
    """
    if surface in SURFACE_LOCATIONS:
        return SURFACE_LOCATIONS[surface]
    cx = float(box.get("x", 0.5)) + float(box.get("w", 0.0)) / 2
    cy = float(box.get("y", 0.5)) + float(box.get("h", 0.0)) / 2
    if cy < 0.16 and 0.3 <= cx <= 0.7:
        return "top-centre (camera / sensor area)", 1.6
    if 0.15 <= cx <= 0.85 and 0.15 <= cy <= 0.85:
        return "central area", 1.8
    return "edge or corner", 0.8


def _detection_score(det: dict[str, Any]) -> float:
    label = det.get("label", "").lower()
    _, loc_mult = location_of(det.get("box") or {}, det.get("surface"))
    # Edge defects are softened for cosmetic classes only; a cracked corner still matters.
    if label in FUNCTIONAL_RISK_CLASSES:
        loc_mult = max(loc_mult, 1.1)
    return effective_area_pct(det) * CLASS_WEIGHTS.get(label, 0.5) * loc_mult


def _raw_to_severity(raw: float) -> float:
    return min(10.0, math.sqrt(raw / 12.0) * 3.4)


def score(detections: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute overall and cosmetic-only severity for a set of detections."""
    damage = [d for d in detections if is_damage(d)]
    if not damage:
        return {
            "severity": 0,
            "cosmetic_severity": 0,
            "has_functional_risk": False,
            "functional_labels": [],
            "damage_count": 0,
        }

    def combined(dets: list[dict[str, Any]]) -> float:
        per_image: dict[int, float] = defaultdict(float)
        for d in dets:
            per_image[int(d.get("image_index", 0))] += _detection_score(d)
        if not per_image:
            return 0.0
        values = sorted(per_image.values(), reverse=True)
        return values[0] + 0.5 * sum(values[1:])

    severity = max(1.0, _raw_to_severity(combined(damage)), _extent_floor(damage))
    if len(damage) >= 3:
        severity = min(10.0, severity + 1.0)

    functional_labels = sorted({d.get("label", "").lower() for d in damage} & FUNCTIONAL_RISK_CLASSES)
    has_risk = bool(functional_labels)
    if has_risk:
        severity = max(severity, MIN_SEVERITY_WITH_CRACK)

    cosmetic = [d for d in damage if d.get("label", "").lower() not in FUNCTIONAL_RISK_CLASSES]
    cosmetic_severity = max(1.0, _raw_to_severity(combined(cosmetic)), _extent_floor(cosmetic)) if cosmetic else 0.0

    return {
        "severity": int(round(severity)),
        "cosmetic_severity": int(round(cosmetic_severity)),
        "has_functional_risk": has_risk,
        "functional_labels": functional_labels,
        "damage_count": len(damage),
    }


def grade_for(severity: int) -> dict[str, str]:
    for max_sev, grade, label, summary in GRADES:
        if severity <= max_sev:
            return {"grade": grade, "label": label, "summary": summary}
    return {"grade": "D", "label": "Poor", "summary": GRADES[-1][3]}


# label -> (impact, what it is [uses {location}/{area}], what it means for the buyer)
_DEFECT_TEXT: dict[str, tuple[str, str, str]] = {
    "crack": (
        "functional_risk",
        "Crack in the {location}.",
        "Cracked glass can spread, cut fingers or let in dust and moisture; a cracked display may also "
        "have touch problems. Plan for a glass/screen replacement.",
    ),
    "scratch": (
        "cosmetic",
        "Scratch in the {location} (~{area}% of the photo).",
        "Cosmetic only; it does not affect how the device works.",
    ),
    "stain": ("cosmetic", "Stain or discolouration in the {location}.", "Usually cleanable; no effect on function."),
    "dent": ("cosmetic", "Dent in the {location}.", "Cosmetic unless it bends the frame near buttons or ports."),
    "screen_defect": (
        "functional_risk",
        "Display fault (dead pixels, lines, patches or burn-in).",
        "These usually get worse over time and are fixed by replacing the display.",
    ),
    "broken_part": (
        "functional_risk",
        "Broken or missing part on the {location}.",
        "Check that it still works; budget for a repair.",
    ),
}


def describe_detection(det: dict[str, Any]) -> dict[str, Any]:
    """Attach impact, location and a plain-language note to a single detection.

    The inspector's own observation (if any) replaces the generic "what it is" sentence.
    """
    label = det.get("label", "").lower()
    location, _ = location_of(det.get("box") or {}, det.get("surface"))
    if label not in _DEFECT_TEXT:
        return {**det, "impact": "none", "location": location, "note": "Area inspected with no defect found."}
    impact, what, meaning = _DEFECT_TEXT[label]
    observed = (det.get("description") or "").strip().rstrip(".")
    lead = (
        f"{observed[0].upper()}{observed[1:]}."
        if observed
        else what.format(location=location, area=round(float(det.get("area_pct", 0.0)), 1))
    )
    return {**det, "impact": impact, "location": location, "note": f"{lead} {meaning}"}


def disclosure_check(declared_condition: str | None, severity: int) -> dict[str, Any] | None:
    """Compare the seller's declared condition with what the photos show."""
    if not declared_condition:
        return None
    max_sev = DECLARED_CONDITION_MAX_SEVERITY.get(declared_condition)
    if max_sev is None:
        return None
    accurate = severity <= max_sev + DISCLOSURE_TOLERANCE
    return {
        "declared_condition": declared_condition,
        "detected_grade": grade_for(severity)["grade"],
        "accurate": accurate,
        "message": (
            "The seller's description matches what the photos show."
            if accurate
            else "The photos show more damage than the seller's declared condition."
        ),
    }
