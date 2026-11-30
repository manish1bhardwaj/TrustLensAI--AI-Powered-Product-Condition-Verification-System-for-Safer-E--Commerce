import os
import logging
from typing import List, Dict, Any, Optional
from services.severity import get_condition_details

logger = logging.getLogger(__name__)


def generate_explanation(
    detections: List[Dict[str, Any]],
    severity: int,
    valuation_data: Optional[Dict[str, Any]] = None,
    device_info: Optional[Dict[str, Any]] = None
) -> str:
    """
    Generates a transparent Actuarial AI Inspection Advisory explaining:
    1. Identified defect classes, spatial locations, and geometric area
    2. Device specification, release year, and hardware age
    3. Mathematical valuation breakdown (Mint Market Baseline -> Repair Deductions -> Scrap Floor)
    4. Technical repair and resale feasibility guidance
    """
    details = get_condition_details(severity)
    grade = details.get("grade", "Grade B")
    condition = details.get("condition", "Moderate Wear")

    # Filter damage vs intact zones
    damage_detections = [d for d in detections if d.get("label", "").lower() != "good" and d.get("is_damage", True)]
    good_detections = [d for d in detections if d.get("label", "").lower() == "good"]

    # Extract device metadata
    dev = (device_info or {}).get("device", {})
    model_name = dev.get("model_name") or "Consumer Electronic Device"
    brand = dev.get("brand") or "Device"
    launch_year = dev.get("launch_year")
    age_years = dev.get("hardware_age_years", 0)

    age_str = f" ({launch_year}, {age_years} yr{'s' if age_years != 1 else ''} old)" if launch_year else ""

    # Flawless / Mint case
    if severity == 0 or not damage_detections:
        verified_msg = (
            f" Verified intact surfaces: {len(good_detections)} distinct zone{'s' if len(good_detections) > 1 else ''} scanned without defect."
            if good_detections else ""
        )
        mint_price_str = ""
        if valuation_data and "recommended_price" in valuation_data:
            rec = valuation_data["recommended_price"]
            mint_price_str = f" Recommended resale valuation is anchored at full mint baseline of ₹{rec:,.2f}."

        return (
            f"No structural or cosmetic defects detected on this {brand} {model_name}{age_str}. "
            f"The unit meets pristine {grade} ({condition}) criteria with full display and optical integrity.{mint_price_str}{verified_msg}"
        )

    # Summarize defect counts and locations
    class_summary: Dict[str, Dict[str, Any]] = {}
    for d in damage_detections:
        lbl = d.get("label", "defect").lower()
        if lbl not in class_summary:
            class_summary[lbl] = {"count": 0, "total_area": 0.0}
        class_summary[lbl]["count"] += 1
        class_summary[lbl]["total_area"] += d.get("area_pct", 5.0)

    damage_parts = []
    if "crack" in class_summary:
        c = class_summary["crack"]
        area = round(c["total_area"], 1)
        count = c["count"]
        word = "severe structural" if area > 40 else "significant" if area > 15 else "hairline"
        damage_parts.append(f"{count} {word} crack{'s' if count > 1 else ''} (~{area}% surface)")

    if "scratch" in class_summary:
        s = class_summary["scratch"]
        count = s["count"]
        area = round(s["total_area"], 1)
        damage_parts.append(f"{count} scratch{'es' if count > 1 else ''} (~{area}% area)")

    if "stain" in class_summary:
        st = class_summary["stain"]
        count = st["count"]
        area = round(st["total_area"], 2)
        damage_parts.append(f"{count} cosmetic stain{'s' if count > 1 else ''} (~{area}% area)")

    for cls in class_summary:
        if cls not in ("crack", "scratch", "stain"):
            info = class_summary[cls]
            damage_parts.append(f"{info['count']} {cls.replace('_', ' ')} defect{'s' if info['count'] > 1 else ''}")

    defect_desc = ", ".join(damage_parts) if damage_parts else "unspecified cosmetic blemishes"

    # Actuarial valuation narrative
    actuarial_desc = ""
    if valuation_data:
        mint_baseline = valuation_data.get("mint_market_baseline", 0.0)
        rec_price = valuation_data.get("recommended_price", 0.0)
        deductions = valuation_data.get("actuarial_deductions", {})
        c_repair = deductions.get("c_repair", 0.0)
        p_cosmetic = deductions.get("p_cosmetic", 0.0)
        v_scrap = deductions.get("v_scrap_floor", 500.0)

        math_parts = []
        if mint_baseline > 0:
            math_parts.append(f"anchored to current ₹{mint_baseline:,.0f} mint baseline")
        if c_repair > 0:
            math_parts.append(f"-₹{c_repair:,.0f} for part replacement & labor")
        if p_cosmetic > 0:
            math_parts.append(f"-₹{p_cosmetic:,.0f} cosmetic wear penalty")
        if rec_price == v_scrap and severity >= 7:
            math_parts.append(f"floored at ₹{v_scrap:,.0f} salvage/parts value")

        if math_parts:
            actuarial_desc = f" Valuation Analysis: {', '.join(math_parts)}, yielding a fair market price of ₹{rec_price:,.2f}."

    # Resale feasibility guidance
    if severity <= 2:
        resale_guidance = "Prime trade-in candidate; minor wear does not compromise functional longevity."
    elif severity <= 4:
        resale_guidance = "Marketable with cosmetic condition disclosure (Grade B)."
    elif severity <= 7:
        resale_guidance = "Refurbishment recommended before listing; deducts module replacement cost."
    else:
        resale_guidance = "Severe structural compromise; recommended strictly for parts harvesting or certified OEM refurbishment."

    intact_note = f" (Cross-referenced against {len(good_detections)} intact zone{'s' if len(good_detections) > 1 else ''})." if good_detections else ""

    return (
        f"Diagnostic Assessment for {brand} {model_name}{age_str}: {defect_desc}. "
        f"Condition Rating: {grade} ({condition}, Severity {severity}/10).{actuarial_desc} "
        f"Technical Advisory: {resale_guidance}{intact_note}"
    )
