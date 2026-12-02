"""Seller trust score (0-100) from the seller's history on the platform.

Factors (weights):
  * disclosure accuracy (45%) - did the declared condition match what inspection found?
  * photo authenticity  (40%) - share of inspections with clean photos
  * dispute record      (15%) - disputes where the evidence supported the buyer

Rates are smoothed with a prior (Bayesian average) so one inspection cannot swing the
score to 0 or 100; sellers with fewer than 3 inspections are labelled "New seller".
"""

from __future__ import annotations

from typing import Any

PRIOR_WEIGHT = 3
DISCLOSURE_PRIOR = 0.8
AUTHENTICITY_PRIOR = 0.9
MIN_HISTORY = 3

LEVELS = [(85, "excellent", "Excellent"), (70, "good", "Good"), (50, "fair", "Fair"), (0, "low", "Low")]


def _smoothed(successes: float, total: int, prior: float) -> float:
    return (successes + prior * PRIOR_WEIGHT) / (total + PRIOR_WEIGHT)


def compute(reports: list[dict[str, Any]], disputes: list[dict[str, Any]]) -> dict[str, Any]:
    analysed = [r["analysis"] for r in reports if isinstance(r.get("analysis"), dict)]
    total = len(analysed)

    disclosures = [a["disclosure"] for a in analysed if a.get("disclosure")]
    accurate = sum(1 for d in disclosures if d.get("accurate"))
    disclosure_rate = _smoothed(accurate, len(disclosures), DISCLOSURE_PRIOR)

    statuses = [a.get("authenticity", {}).get("status") for a in analysed]
    clean = statuses.count("verified") + 0.5 * statuses.count("needs_review")
    authenticity_rate = _smoothed(clean, total, AUTHENTICITY_PRIOR)

    supported = sum(1 for d in disputes if d.get("verdict") == "supported")
    partial = sum(1 for d in disputes if d.get("verdict") == "partially_supported")
    dispute_penalty = min(1.0, (supported + 0.5 * partial) / max(1, total) * 3)

    score = round(100 * (0.45 * disclosure_rate + 0.40 * authenticity_rate + 0.15 * (1 - dispute_penalty)))
    if total < MIN_HISTORY:
        level, label = "new", "New seller"
    else:
        level, label = next((lv, lb) for threshold, lv, lb in LEVELS if score >= threshold)

    return {
        "score": score,
        "level": level,
        "label": label,
        "provisional": total < MIN_HISTORY,
        "inspections": total,
        "factors": [
            {
                "key": "disclosure",
                "label": "Accurate condition descriptions",
                "value": f"{accurate} of {len(disclosures)}" if disclosures else "No declarations yet",
                "rate": round(disclosure_rate, 3),
            },
            {
                "key": "authenticity",
                "label": "Inspections with genuine photos",
                "value": f"{statuses.count('verified')} of {total}" if total else "No inspections yet",
                "rate": round(authenticity_rate, 3),
            },
            {
                "key": "disputes",
                "label": "Disputes upheld against seller",
                "value": f"{supported} upheld, {partial} partly upheld" if disputes else "None",
                "rate": round(1 - dispute_penalty, 3),
            },
        ],
    }
