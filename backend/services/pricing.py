from typing import Dict, Any, List, Optional
import logging

logger = logging.getLogger(__name__)


def calculate_actuarial_valuation(
    device: Optional[Dict[str, Any]] = None,
    severity: int = 0,
    detections: Optional[List[Dict[str, Any]]] = None,
    user_base_price: Optional[float] = None,
    device_info: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Bug-Free Actuarial Resale Valuation Engine:
    V_final = max(V_scrap, min(V_mint_today, V_mint_today - C_repair - P_cosmetic - P_risk))

    Enforces strict mathematical invariants:
    1. recommended_price <= mint_value (NEVER exceeds undamaged mint baseline!)
    2. recommended_price >= scrap_floor (Motherboard/parts floor: max(400, 8% of mint))
    3. Fair trading range strictly bounded [scrap_floor, mint_value]
    """
    dev_source = device_info if device_info is not None else device
    dev = (dev_source or {}).get("device", dev_source or {})
    
    # 1. Determine Mint Baseline (V_mint)
    mint_value = float(
        dev.get("current_mint_resale_inr") or
        dev.get("current_mint_market_value") or
        0.0
    )
    launch_msrp = float(dev.get("launch_msrp_inr", user_base_price or (mint_value * 2.5 if mint_value > 0 else 45000.0)))
    
    if mint_value <= 0:
        # Exponential age depreciation: V_mint = P_launch * (1 - 0.25) * (0.72) ^ (age - 1)
        launch_year = int(dev.get("release_year") or dev.get("launch_year") or 2023)
        age = max(0.5, float(2026 - launch_year))
        mint_value = max(800.0, launch_msrp * 0.75 * (0.72 ** max(0.0, age - 1.0)))

    mint_value = round(mint_value, 2)
    screen_cost = float(dev.get("screen_repair_cost_inr") or dev.get("screen_replacement_cost_inr") or mint_value * 0.45)
    body_cost = float(dev.get("body_repair_cost_inr") or dev.get("body_panel_repair_cost_inr") or mint_value * 0.25)

    damage_dets = [d for d in (detections or []) if d.get("label") != "good" and d.get("is_damage", True)]
    has_crack = any(d.get("label") == "crack" for d in damage_dets)
    scratch_count = sum(1 for d in damage_dets if d.get("label") == "scratch")
    stain_count = sum(1 for d in damage_dets if d.get("label") == "stain")

    # 2. Repair deductions based on actual defect types
    repair_deduction = 0.0
    repair_items = []

    if has_crack:
        # Display module replacement capped at 75% of device mint baseline
        c = min(screen_cost, mint_value * 0.75)
        repair_deduction += c
        repair_items.append({
            "component": "Display / Screen Module",
            "reason": "Structural display crack requires screen digitizer assembly replacement",
            "cost": round(c, 2)
        })

    if scratch_count > 0:
        c = min(body_cost * 0.4, mint_value * 0.04 * scratch_count)
        repair_deduction += c
        repair_items.append({
            "component": f"{scratch_count} Surface Scratch(es)",
            "reason": "Cosmetic chassis / housing surface abrasions",
            "cost": round(c, 2)
        })

    if stain_count > 0:
        c = min(body_cost * 0.3, mint_value * 0.03 * stain_count)
        repair_deduction += c
        repair_items.append({
            "component": f"{stain_count} Surface Stain(s)",
            "reason": "Chemical smudge or chassis discoloration",
            "cost": round(c, 2)
        })

    # 3. Scrap / Parts salvage floor (8% of mint value, minimum Rs. 400)
    scrap_floor = max(400.0, round(mint_value * 0.08, 2))

    # 4. Strictly locked recommended price: bounded between scrap_floor and mint_value
    unclamped = mint_value - repair_deduction
    recommended = max(scrap_floor, round(unclamped, 2))
    recommended = min(recommended, mint_value)  # Invariant: NEVER EXCEED MINT PRICE!

    # 5. Fair market trading spread
    spread = 0.06 if severity <= 3 else 0.10
    min_price = max(scrap_floor, round(recommended * (1.0 - spread), 2))
    max_price = min(mint_value, round(recommended * (1.0 + spread), 2))

    total_depreciation = round(mint_value - recommended, 2)
    discount_pct = round((total_depreciation / mint_value * 100), 1) if mint_value > 0 else 0.0

    return {
        "base_price": round(launch_msrp, 2),
        "launch_msrp": round(launch_msrp, 2),
        "mint_market_baseline": mint_value,
        "mint_baseline": mint_value,
        "recommended_price": recommended,
        "repair_deduction": total_depreciation,
        "estimated_depreciation": total_depreciation,
        "discount_percent": discount_pct,
        "scrap_floor": scrap_floor,
        "price_range": {
            "min": min_price,
            "max": max_price
        },
        "actuarial_deductions": {
            "c_repair": round(repair_deduction, 2),
            "v_scrap_floor": scrap_floor,
            "repair_items": repair_items
        }
    }


def recommend_price(
    base_price: float,
    severity: int,
    device_info: Optional[Dict[str, Any]] = None,
    detections: Optional[List[Dict[str, Any]]] = None
) -> float:
    valuation = calculate_actuarial_valuation(
        device=device_info,
        severity=severity,
        detections=detections,
        user_base_price=base_price
    )
    return valuation["recommended_price"]


def get_valuation_breakdown(
    base_price: float,
    severity: int,
    detections: Optional[List[Dict[str, Any]]] = None,
    device_info: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    return calculate_actuarial_valuation(
        device=device_info,
        severity=severity,
        detections=detections,
        user_base_price=base_price
    )
