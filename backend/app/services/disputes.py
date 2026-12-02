"""AI-assisted dispute resolution.

A buyer uploads photos of the device as received. We re-run damage detection with the
same model, compare against the original inspection and produce an evidence report with
a suggested outcome. The verdict is a recommendation for a human moderator: photos can
show *that* new damage exists, not whether it happened before shipping or in transit.
"""

from __future__ import annotations

from typing import Any

from app.services import catalog
from app.services import severity as severity_svc
from app.services import valuation as valuation_svc
from app.services.authenticity import hamming
from app.services.explanation import inr

VERDICT_TEXT = {
    "supported": "The new photos show significant damage that was not in the original inspection.",
    "partially_supported": "The new photos show some additional wear or damage compared with the original inspection.",
    "consistent_with_listing": "The device's condition matches the original inspection.",
    "inconclusive": "The evidence is not reliable enough to decide automatically.",
}


GRADE_ORDER = ["A+", "A", "B", "C", "D"]
CONFIDENT = 0.75


def _same_model(a: str, b: str) -> bool:
    a, b = catalog.normalize(a), catalog.normalize(b)
    return not a or not b or a in b or b in a  # "redmi note 7" vs "redmi note 7 pro" is not a mismatch


def different_device(original: dict[str, Any], seen: dict[str, Any] | None) -> str | None:
    """Return a description if the dispute photos confidently show another device."""
    if not seen or float(seen.get("confidence") or 0) < CONFIDENT:
        return None
    listed = original.get("ai_identification") or {}
    if float(listed.get("confidence") or 0) < CONFIDENT:
        # Fall back to the listed device details.
        listed = {k: original["device"].get(k) for k in ("category", "brand", "model")}
    seen_name = f"{seen.get('brand', '')} {seen.get('model', '')}".strip()
    if seen.get("is_electronic_device") is False:
        return "not an electronic device"
    if listed.get("category") and seen.get("category") and listed["category"] != seen["category"]:
        return f"a {seen['category']}, listing was a {listed['category']}"
    if (
        listed.get("brand")
        and seen.get("brand")
        and catalog.normalize(listed["brand"]) != catalog.normalize(seen["brand"])
    ):
        return seen_name
    if not _same_model(str(listed.get("model") or ""), str(seen.get("model") or "")):
        return seen_name
    return None


def evaluate(
    *,
    original: dict[str, Any],
    new_detections: list[dict[str, Any]],
    new_hashes: list[str],
    listing_hashes: list[str],
    max_hash_distance: int,
    new_identification: dict[str, Any] | None = None,
) -> dict[str, Any]:
    orig_condition = original["condition"]
    orig_labels = {d["label"] for d in orig_condition["detections"] if severity_svc.is_damage(d)}
    new_score = severity_svc.score(new_detections)
    new_labels = {d["label"] for d in new_detections if severity_svc.is_damage(d)}
    new_types = sorted(new_labels - orig_labels)
    delta = new_score["severity"] - orig_condition["severity"]

    evidence = [
        f"Original inspection: Grade {orig_condition['grade']} (severity {orig_condition['severity']}/10).",
        f"Buyer's photos: Grade {severity_svc.grade_for(new_score['severity'])['grade']} (severity {new_score['severity']}/10).",
    ]
    if new_types:
        evidence.append("Damage types not present before: " + ", ".join(new_types) + ".")

    reused = any(hamming(n, o) <= max_hash_distance for n in new_hashes for o in listing_hashes)
    other_device = different_device(original, new_identification)
    grade_worse = GRADE_ORDER.index(severity_svc.grade_for(new_score["severity"])["grade"]) > GRADE_ORDER.index(
        orig_condition["grade"]
    )
    if reused:
        verdict = "inconclusive"
        evidence.append("Some dispute photos are copies of the original listing photos, so they show nothing new.")
    elif other_device:
        verdict = "inconclusive"
        evidence.append(f"The dispute photos appear to show a different device ({other_device}).")
    elif set(new_types) & severity_svc.FUNCTIONAL_RISK_CLASSES or delta >= 3:
        verdict = "supported"
    elif new_types or delta >= 2 or grade_worse:
        verdict = "partially_supported"
    else:
        verdict = "consistent_with_listing"

    refund = 0.0
    if verdict in ("supported", "partially_supported"):
        revalued = valuation_svc.valuate(device=original["device"], severity=new_score)
        refund = max(0.0, original["valuation"]["recommended_price"] - revalued["recommended_price"])
        evidence.append(
            f"Value at listed condition {inr(original['valuation']['recommended_price'])}; "
            f"value in received condition {inr(revalued['recommended_price'])}."
        )

    recommendation = {
        "supported": f"Offer a return, or a partial refund of about {inr(refund)}.",
        "partially_supported": f"Consider a partial refund of about {inr(refund)}.",
        "consistent_with_listing": "No refund indicated by the photos. Escalate only with other evidence (e.g. a functional fault).",
        "inconclusive": "Ask the buyer for new, original photos of the device.",
    }[verdict]

    return {
        "verdict": verdict,
        "summary": VERDICT_TEXT[verdict],
        "recommendation": recommendation,
        "suggested_refund": refund,
        "severity_before": orig_condition["severity"],
        "severity_after": new_score["severity"],
        "new_damage_types": new_types,
        "evidence": evidence,
        "detections": [severity_svc.describe_detection(d) for d in new_detections],
        "note": "Automated assessment. Photos cannot tell whether damage happened before shipping or in transit.",
    }
