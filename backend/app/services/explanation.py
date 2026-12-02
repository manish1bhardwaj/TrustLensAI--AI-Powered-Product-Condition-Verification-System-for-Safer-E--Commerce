"""Human-readable condition explanation, built deterministically from the analysis.

Generated from the computed data (not an LLM) so every sentence is traceable to a
measurement and the same inspection always reads the same way.
"""

from __future__ import annotations

from collections import Counter
from typing import Any

LIMITATIONS = (
    "Photos cannot show battery health, internal faults, water damage or whether the device is "
    "locked to an account. Ask the seller or test these in person."
)

CATEGORY_LIMITATIONS = {
    "tv": (
        "Panel faults such as dead pixels, lines, backlight bleed or burn-in only show with the screen on: "
        "ask for a photo or video of it displaying a plain white and a plain dark image."
    ),
    "laptop": "Keyboard, trackpad, ports, hinge stiffness and battery cycle count can't be judged from photos.",
    "tablet": "Touch response and battery health can't be judged from photos.",
}


def inr(amount: float) -> str:
    """Format a number with Indian digit grouping: 123456 -> ₹1,23,456."""
    n = int(round(amount))
    s = str(abs(n))
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        groups = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        s = ",".join(groups) + "," + tail
    return f"{'-' if n < 0 else ''}₹{s}"


def _plural(n: int, word: str, plural: str | None = None) -> str:
    return f"{n} {word if n == 1 else (plural or word + 's')}"


def usability_verdict(condition: dict[str, Any], category: str = "smartphone") -> dict[str, str]:
    sev = condition["severity"]
    if sev == 0:
        return {"level": "none", "text": "No visible damage. It should look and work like a well-kept device."}
    functional = set(condition.get("functional_labels") or (["crack"] if condition["has_functional_risk"] else []))
    if functional and "crack" not in functional:
        problems = []
        if "screen_defect" in functional:
            problems.append("the display shows faults such as dead pixels, lines or discoloured areas")
        if "broken_part" in functional:
            problems.append("a part looks broken or missing (for example a hinge, key, port or stand)")
        return {
            "level": "high" if sev >= 8 else "medium",
            "text": f"Works with problems: {' and '.join(problems)}. Check these in person and budget for a repair.",
        }
    if condition["has_functional_risk"]:
        if category == "tv":
            return {
                "level": "high",
                "text": "Cracked panel. A TV with a cracked screen usually shows lines or dark areas, and a panel "
                "replacement often costs more than the TV is worth. Treat it as a parts unit unless proven working.",
            }
        if category == "laptop":
            return {
                "level": "high" if sev >= 8 else "medium",
                "text": "Crack on the display or body. The screen may show lines or flicker and the crack can spread "
                "when the lid is opened and closed. Budget for a display or housing replacement.",
            }
        if sev >= 8:
            return {
                "level": "high",
                "text": "Major damage including cracked glass. Expect to repair it before regular use; touch, cameras or water resistance may be affected.",
            }
        return {
            "level": "medium",
            "text": "Cracked glass. It may still work day to day, but the crack can spread and touch or water resistance may be affected. Budget for a glass/screen replacement.",
        }
    if sev <= 2:
        return {"level": "low", "text": "Light cosmetic wear only. It does not affect how the device works."}
    return {
        "level": "low",
        "text": "Visible cosmetic wear (scratches or marks). Works normally; only the appearance is affected.",
    }


def build(
    *,
    device: dict[str, Any],
    condition: dict[str, Any],
    valuation: dict[str, Any],
    authenticity: dict[str, Any],
    disclosure: dict[str, Any] | None,
) -> dict[str, Any]:
    name = device["display_name"]
    damage = [d for d in condition["detections"] if d.get("impact") in ("cosmetic", "functional_risk")]
    counts = Counter(d["label"] for d in damage)
    usability = usability_verdict(condition, device.get("category", "smartphone"))

    if damage:
        parts = []
        names = (
            ("crack", "crack", "cracks"),
            ("screen_defect", "display fault", "display faults"),
            ("broken_part", "broken part", "broken parts"),
            ("dent", "dent", "dents"),
            ("scratch", "scratch", "scratches"),
            ("stain", "stain", "stains"),
        )
        for label, singular, plural in names:
            if counts.get(label):
                parts.append(_plural(counts[label], singular, plural))
        found = "We found " + ", ".join(parts) + f" across {_plural(len({d['image_index'] for d in damage}), 'photo')}."
    else:
        found = "We found no cracks, scratches, dents, stains or broken parts in the photos."

    age = valuation["age_years"]
    price_lines = [
        f"{name} launched in {valuation['release_year']} at {inr(valuation['launch_price'])}.",
    ]
    if valuation["basis"] == "age_depreciation":
        unsupported = (
            " It is past its typical software-update period, which lowers demand further."
            if valuation["years_unsupported"]
            else ""
        )
        price_lines.append(
            f"A {age}-year-old unit in mint condition sells for about {inr(valuation['mint_value'])} today.{unsupported}"
            if age
            else f"A recent unit in mint condition sells for about {inr(valuation['mint_value'])}."
        )
    else:
        price_lines.append(f"The seller's market price for a mint unit is {inr(valuation['mint_value'])}.")
    deductions = []
    if valuation["repair_cost"]:
        deductions.append(
            f"{inr(valuation['repair_cost'])} for {valuation.get('repair_label', 'glass/screen replacement').lower()}"
        )
    if valuation["cosmetic_penalty"]:
        deductions.append(f"{inr(valuation['cosmetic_penalty'])} for cosmetic wear")
    if valuation["risk_penalty"]:
        deductions.append(f"{inr(valuation['risk_penalty'])} for the risk of hidden damage")
    if deductions:
        price_lines.append("We subtract " + " and ".join(deductions) + ".")
    price_lines.append(
        f"Fair price: {inr(valuation['price_range']['low'])} - {inr(valuation['price_range']['high'])} "
        f"(recommended {inr(valuation['recommended_price'])})."
    )

    auth_text = authenticity["summary"]
    issues = [c["detail"] for c in authenticity["checks"] if c["status"] in ("warn", "fail")]
    if issues:
        auth_text += " " + " ".join(issues[:3])

    headline = f"{condition['grade_label']} condition (Grade {condition['grade']}) - {usability['text'].split('.')[0]}."
    sections = {
        "headline": headline,
        "what_we_found": found,
        "daily_use": usability["text"],
        "price": " ".join(price_lines),
        "authenticity": auth_text,
        "disclosure": disclosure["message"] if disclosure else None,
        "limitations": " ".join(
            p
            for p in (
                CATEGORY_LIMITATIONS.get(device.get("category", "")),
                LIMITATIONS,
            )
            if p
        ),
    }
    text = " ".join(v for k, v in sections.items() if v and k != "limitations")
    return {**sections, "usability_level": usability["level"], "text": text}
