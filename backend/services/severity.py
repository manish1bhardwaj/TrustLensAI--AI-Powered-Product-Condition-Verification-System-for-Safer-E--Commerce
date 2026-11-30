import math
from typing import List, Dict, Any

# Class-specific weights
CLASS_WEIGHTS = {
    'crack': 1.0,
    'scratch': 0.6,
    'stain': 0.35,
    'good': 0.0
}


def calculate_effective_damage_area(det: Dict[str, Any]) -> float:
    """
    Computes true damaged surface area by applying thin-defect geometric correction.
    Solves the bounding box overestimate issue where a diagonal hairline crack creates
    an 85% area box even though the crack itself is thin.
    """
    box = det.get("box", {})
    w = box.get("w", 0.0)
    h = box.get("h", 0.0)
    area_pct = det.get("area_pct", 5.0)
    label = det.get("label", "").lower()

    if label == "good":
        return 0.0

    # If width and height are available, compute aspect ratio thinness factor
    if w > 0 and h > 0:
        aspect = min(w, h) / max(w, h)
        # For elongated defects (cracks/scratches), true damaged surface is a fraction of the bounding rect
        if label in ["crack", "scratch"]:
            if aspect < 0.35:
                # Elongated crack or linear scratch
                thinness_correction = max(0.20, aspect * 1.5)
            elif area_pct > 30.0:
                # Diagonal crack covering a wide box
                thinness_correction = 0.45
            else:
                thinness_correction = 0.75
            return round(area_pct * thinness_correction, 2)

    # Fallback default scaling for large crack boxes
    if label == "crack" and area_pct > 40.0:
        return round(area_pct * 0.50, 2)

    return round(area_pct, 2)


def get_location_multiplier(box: Dict[str, Any], label: str) -> float:
    """
    Spatial Location Multiplier:
    Differentiates between functional defects (direct OLED screen or selfie camera)
    and superficial cosmetic defects on outer bezels or back housing.
    """
    if not box:
        return 1.0

    cx = box.get("x", 0.5) + box.get("w", 0.0) / 2.0
    cy = box.get("y", 0.5) + box.get("h", 0.0) / 2.0

    # Top camera / sensor notch area
    if cy < 0.16 and 0.30 <= cx <= 0.70:
        return 1.8 if label == "crack" else 1.3

    # Primary display active touch zone (center 70% of device)
    if 0.15 <= cx <= 0.85 and 0.15 <= cy <= 0.85:
        return 2.2 if label == "crack" else 1.25

    # Peripheral edge or back chassis
    return 0.70 if label in ["scratch", "stain"] else 1.1


def calculate_severity(detections: List[Dict[str, Any]]) -> int:
    """
    Calculate an accurate severity score (0–10) based on YOLO detections.
    Combines:
    1. Class weights (crack=1.0, scratch=0.6, stain=0.35)
    2. Geometric thin-crack area correction
    3. Spatial location multipliers (screen vs bezel vs chassis)
    """
    if not detections:
        return 0

    total_weighted_score = 0.0
    damage_count = 0

    for det in detections:
        label = det.get("label", "").lower()
        if label == "good" or not det.get("is_damage", True):
            continue

        damage_count += 1
        eff_area = calculate_effective_damage_area(det)
        class_weight = CLASS_WEIGHTS.get(label, 0.5)
        loc_mult = get_location_multiplier(det.get("box", {}), label)

        det_score = eff_area * class_weight * loc_mult
        total_weighted_score += det_score

    if total_weighted_score <= 0.0:
        return 0

    # Non-linear log-scaled normalization to map to 1-10
    raw_norm = total_weighted_score / 12.0
    severity_score = min(round(math.sqrt(raw_norm) * 3.4, 1), 10.0)
    severity_score = max(severity_score, 1.0)

    # Multiplicity buffer if device has >= 3 distinct damage zones
    if damage_count >= 3:
        severity_score = min(10.0, severity_score + 1.0)

    return int(round(severity_score))


def get_condition_label(severity: int) -> str:
    """Get human-readable condition label from severity score."""
    if severity == 0:
        return "Good"
    elif severity <= 2:
        return "Minor Damage"
    elif severity <= 4:
        return "Moderate Damage"
    elif severity <= 7:
        return "Severe Damage"
    else:
        return "Critical Damage"


def get_condition_details(severity: int) -> Dict[str, Any]:
    """Detailed condition grade, description, and warranty implications."""
    if severity == 0:
        return {
            "grade": "Grade A+",
            "condition": "Flawless / Mint",
            "description": "Pristine physical condition with zero detectable structural or cosmetic blemishes.",
            "color": "emerald",
            "trade_in_eligible": True
        }
    elif severity <= 2:
        return {
            "grade": "Grade A",
            "condition": "Minor Wear",
            "description": "Superficial hairline scratches or minor cosmetic scuffs on outer chassis. Full functional integrity intact.",
            "color": "teal",
            "trade_in_eligible": True
        }
    elif severity <= 4:
        return {
            "grade": "Grade B",
            "condition": "Moderate Wear",
            "description": "Noticeable surface abrasions or minor casing dents. Touch display and optics fully operative.",
            "color": "blue",
            "trade_in_eligible": True
        }
    elif severity <= 7:
        return {
            "grade": "Grade C",
            "condition": "Heavy Damage",
            "description": "Significant structural fracture or multiple deep scratches. Part replacement recommended for optimal resale.",
            "color": "amber",
            "trade_in_eligible": True
        }
    else:
        return {
            "grade": "Grade D",
            "condition": "Critical / Scrap",
            "description": "Severe structural fracture across primary display panel or chassis. Device priced at salvage parts floor value.",
            "color": "rose",
            "trade_in_eligible": False
        }
