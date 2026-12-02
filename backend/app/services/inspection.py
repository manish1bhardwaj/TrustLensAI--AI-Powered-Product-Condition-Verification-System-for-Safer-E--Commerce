"""Inspection pipeline and report serialization.

    load photos -> quality gate -> identify device -> authenticity & reuse checks
    -> damage detection -> severity & grade -> valuation -> explanation -> persist

The complete result is stored as an immutable `analysis` snapshot, so a report always
shows exactly what was computed at inspection time.
"""

from __future__ import annotations

import io
import logging
from typing import Any

from PIL import Image, ImageOps

from app.core.config import Settings
from app.core.errors import Forbidden, ValidationFailed
from app.db import Repository
from app.schemas import InspectionCreate
from app.services import authenticity, catalog, explanation, severity, storage, trust, valuation
from app.services import device as device_svc
from app.services.detection.base import Detector

logger = logging.getLogger(__name__)

ANALYSIS_VERSION = 2
WORKING_MAX_SIDE = 2048


class LoadedImage:
    __slots__ = ("key", "raw", "original", "oriented")

    def __init__(self, key: str, raw: bytes, original: Image.Image, oriented: Image.Image) -> None:
        self.key, self.raw, self.original, self.oriented = key, raw, original, oriented


def load_images(user_id: int, refs: list[str], settings: Settings, repo: Repository) -> list[LoadedImage]:
    if len(refs) > settings.max_images_per_inspection:
        raise ValidationFailed(f"At most {settings.max_images_per_inspection} photos per inspection")
    loaded, problems = [], []
    for position, ref in enumerate(refs, start=1):
        key = storage.key_from_reference(ref)
        if not storage.owns(user_id, key):
            raise Forbidden("You can only use photos you uploaded.")
        raw = storage.read(key, repo)
        original = Image.open(io.BytesIO(raw))
        original.load()
        oriented = ImageOps.exif_transpose(original).convert("RGB")
        issues = authenticity.quality_issues(oriented, settings.min_image_side_px)
        if issues:
            problems.append(f"Photo {position}: {'; '.join(issues)}")
        oriented.thumbnail((WORKING_MAX_SIDE, WORKING_MAX_SIDE))
        loaded.append(LoadedImage(key, raw, original, oriented))
    if problems:
        raise ValidationFailed("Some photos can't be inspected. " + " ".join(problems), details=problems)
    return loaded


def run(
    *,
    user: dict[str, Any],
    payload: InspectionCreate,
    repo: Repository,
    detector: Detector,
    settings: Settings,
) -> dict[str, Any]:
    images = load_images(user["id"], payload.image_keys, settings, repo)
    pil_images = [img.oriented for img in images]

    # One AI request: device identity + every visible defect on every photo.
    claimed = catalog.get_device(payload.catalog_id) if payload.catalog_id else None
    hint = claimed.display_name if claimed else " ".join(p for p in (payload.brand, payload.model) if p)
    result = detector.inspect(pil_images, hint=hint)

    device, extra_checks = device_svc.resolve(
        ai=result["identification"],
        catalog_id=payload.catalog_id,
        brand=payload.brand,
        model=payload.model,
        category=payload.category,
        release_year=payload.release_year,
        launch_price=payload.launch_price,
    )

    category = device["category"]
    image_reports = [
        authenticity.analyze_image(i.original, i.oriented, i.raw, idx, category) for idx, i in enumerate(images)
    ]
    authenticity.duplicate_checks(
        image_reports,
        repo.list_image_hashes(),
        owner_id=user["id"],
        max_distance=settings.duplicate_hash_max_distance,
    )
    auth = authenticity.summarize(image_reports, extra_checks)

    raw_detections = result["detections"]
    detections = [severity.describe_detection(d) for d in raw_detections]
    scores = severity.score(raw_detections)
    grade = severity.grade_for(scores["severity"])
    damage_conf = [d["confidence"] for d in raw_detections if severity.is_damage(d)]
    condition = {
        **scores,
        "grade": grade["grade"],
        "grade_label": grade["label"],
        "summary": grade["summary"],
        "detections": detections,
        "model_confidence": round(sum(damage_conf) / len(damage_conf), 3) if damage_conf else None,
    }

    value = valuation.valuate(device=device, severity=scores, market_price_override=payload.market_price)
    disclosure = severity.disclosure_check(payload.declared_condition, scores["severity"])
    explained = explanation.build(
        device=device, condition=condition, valuation=value, authenticity=auth, disclosure=disclosure
    )

    hashes = auth.pop("hashes")
    analysis = {
        "version": ANALYSIS_VERSION,
        "image_keys": [i.key for i in images],
        "device": device,
        "condition": condition,
        "valuation": value,
        "authenticity": auth,
        "disclosure": disclosure,
        "explanation": explained,
        "detector": detector.name,
        # What the AI saw in the photos; disputes compare against it.
        "ai_identification": result["identification"],
        "notes": payload.notes,
    }
    urls = [storage.url_for(i.key) for i in images]
    row = repo.create_report(
        {
            "user_id": user["id"],
            # Legacy columns, kept populated for backwards compatibility.
            "base_price": device["launch_price"],
            "severity": scores["severity"],
            "recommended_price": value["recommended_price"],
            "explanation": explained["text"],
            "image_urls": urls,
            "detections": raw_detections,
            # New columns (migrations/002_trust_layer.sql).
            "declared_condition": payload.declared_condition,
            "analysis": analysis,
        }
    )
    repo.add_images(
        [
            {"report_id": row["id"], "user_id": user["id"], "url": url, "phash": h}
            for url, h in zip(urls, hashes, strict=True)
        ]
    )
    logger.info(
        "Inspection %s: %s grade=%s price=%s auth=%s detections=%d",
        row["id"],
        device["display_name"],
        grade["grade"],
        value["recommended_price"],
        auth["status"],
        len(detections),
    )
    # Analysis is done and stored; keep only display-sized copies of the photos.
    storage.compact([i.key for i in images], repo)
    return row


# --- Serialization -------------------------------------------------------------------------
def _legacy_view(row: dict[str, Any]) -> dict[str, Any]:
    sev = int(row.get("severity") or 0)
    grade = severity.grade_for(sev)
    price = float(row.get("recommended_price") or 0)
    detections = [
        {
            "label": d.get("label", ""),
            "confidence": d.get("confidence"),
            "impact": "functional_risk" if d.get("label") == "crack" else "cosmetic",
            "note": f"{d.get('label', 'defect').capitalize()} detected.",
            "image_index": d.get("image_index", 0),
            "box": None,
        }
        for d in (row.get("detections") or [])
        if d.get("label") != "good"
    ]
    return {
        "legacy": True,
        "images": [{"index": i, "url": u} for i, u in enumerate(row.get("image_urls") or [])],
        "device": None,
        "condition": {
            "severity": sev,
            "grade": grade["grade"],
            "grade_label": grade["label"],
            "summary": grade["summary"],
            "detections": detections,
            "has_functional_risk": any(d["label"] == "crack" for d in detections),
        },
        "valuation": {"recommended_price": price, "currency": "INR", "breakdown": []},
        "authenticity": None,
        "disclosure": None,
        "explanation": {
            "headline": f"{grade['label']} condition (Grade {grade['grade']})",
            "text": row.get("explanation") or "",
            "limitations": explanation.LIMITATIONS,
        },
        "detector": None,
        "notes": None,
    }


def to_view(row: dict[str, Any]) -> dict[str, Any]:
    analysis = row.get("analysis")
    if isinstance(analysis, dict) and analysis.get("version") == ANALYSIS_VERSION:
        body = {
            "legacy": False,
            "images": [{"index": i, "url": storage.url_for(k)} for i, k in enumerate(analysis["image_keys"])],
            **{
                k: analysis.get(k)
                for k in (
                    "device",
                    "condition",
                    "valuation",
                    "authenticity",
                    "disclosure",
                    "explanation",
                    "detector",
                    "notes",
                )
            },
        }
    else:
        body = _legacy_view(row)
    return {
        "id": row["id"],
        "public_id": str(row["public_id"]) if row.get("public_id") else None,
        "created_at": row.get("created_at"),
        "declared_condition": row.get("declared_condition"),
        **body,
    }


def to_summary(row: dict[str, Any]) -> dict[str, Any]:
    view = to_view(row)
    return {
        "id": view["id"],
        "public_id": view["public_id"],
        "created_at": view["created_at"],
        "device_name": (view["device"] or {}).get("display_name", "Device (older report)"),
        "grade": view["condition"]["grade"],
        "grade_label": view["condition"]["grade_label"],
        "severity": view["condition"]["severity"],
        "recommended_price": view["valuation"].get("recommended_price"),
        "authenticity_status": (view["authenticity"] or {}).get("status"),
        "thumbnail": view["images"][0]["url"] if view["images"] else None,
        "legacy": view["legacy"],
    }


def seller_trust(repo: Repository, seller_id: int) -> dict[str, Any]:
    return trust.compute(repo.list_all_reports_for_user(seller_id), repo.list_disputes_for_seller(seller_id))
