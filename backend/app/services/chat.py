"""Buyer Q&A about a specific inspection report.

With an LLM configured, answers are generated from the report data only (the model is
told to say when the report does not contain the answer). Without one, a small intent
matcher answers the common questions from the same data.
"""

from __future__ import annotations

import json
import re
from typing import Any

from app.services.llm import LLMClient, LLMUnavailable

SYSTEM = (
    "You are TrustLens, an assistant on a second-hand electronics marketplace. Answer the buyer's "
    "question using ONLY the inspection report provided. If the report does not contain the answer "
    "(e.g. battery health, internal faults), say so plainly and suggest what to ask the seller. "
    "Never invent facts. Keep answers under 90 words, friendly and concrete. Prices are in INR."
)

_INTENTS: list[tuple[str, tuple[str, ...]]] = [
    (
        "limitations",
        (
            "battery",
            "water",
            "icloud",
            "lock",
            "imei",
            "warranty",
            "bill",
            "invoice",
            "charger",
            "box",
            "internal",
            "speaker",
            "mic",
        ),
    ),
    ("price", ("price", "worth", "cost", "value", "fair", "pay", "cheap", "expensive", "offer", "₹", "rs")),
    ("authenticity", ("fake", "real", "genuine", "authentic", "edited", "stolen", "photo", "scam", "original")),
    ("seller", ("seller", "trust", "reliable")),
    ("usability", ("work", "use", "usable", "function", "touch", "daily", "fine", "ok")),
    ("damage", ("crack", "scratch", "damage", "dent", "stain", "condition", "broken", "screen", "back", "grade")),
]


def build_context(view: dict[str, Any]) -> dict[str, Any]:
    exp = view.get("explanation") or {}
    return {
        "device": {k: view["device"].get(k) for k in ("display_name", "release_year", "category")}
        if view.get("device")
        else None,
        "condition": {
            "grade": view["condition"]["grade"],
            "label": view["condition"]["grade_label"],
            "severity_0_to_10": view["condition"]["severity"],
            "defects": [d["note"] for d in view["condition"]["detections"] if d.get("impact") != "none"],
        },
        "daily_use": exp.get("daily_use"),
        "price": exp.get("price"),
        "recommended_price": (view.get("valuation") or {}).get("recommended_price"),
        "authenticity": exp.get("authenticity"),
        "seller_trust": view.get("seller", {}).get("trust") if view.get("seller") else None,
        "cannot_tell_from_photos": exp.get("limitations"),
    }


def _intent(question: str) -> str:
    q = question.lower()
    for name, words in _INTENTS:
        if any(re.search(rf"\b{re.escape(w)}", q) for w in words):
            return name
    return "summary"


def _rule_answer(question: str, view: dict[str, Any]) -> str:
    intent = _intent(question)
    exp = view.get("explanation") or {}

    if intent == "price":
        return exp.get("price") or "This report has no price recommendation."
    if intent == "damage":
        return f"{exp.get('what_we_found', '')} {exp.get('daily_use', '')}".strip()
    if intent == "usability":
        return exp.get("daily_use") or "The report has no usability assessment."
    if intent == "authenticity":
        return exp.get("authenticity") or "No authenticity data is available for this report."
    if intent == "seller":
        trust = (view.get("seller") or {}).get("trust")
        if not trust:
            return "No seller history is available."
        return (
            f"Seller trust score: {trust['score']}/100 ({trust['label']}), based on {trust['inspections']} inspection(s). "
            + " ".join(f"{f['label']}: {f['value']}." for f in trust["factors"])
        )
    if intent == "limitations":
        return exp.get("limitations", "")
    return f"{exp.get('headline', '')} {exp.get('price', '')}".strip()


def answer(question: str, view: dict[str, Any], llm: LLMClient) -> dict[str, str]:
    question = question.strip()
    if llm.enabled:
        try:
            prompt = (
                "Inspection report (JSON):\n"
                + json.dumps(build_context(view), ensure_ascii=False)
                + f"\n\nBuyer question: {question}"
            )
            text = llm.generate(system=SYSTEM, prompt=prompt, temperature=0.3).strip()
            if text:
                return {"answer": text, "source": "ai"}
        except LLMUnavailable:
            pass
    return {"answer": _rule_answer(question, view), "source": "rules"}
