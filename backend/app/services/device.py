"""Device resolution: which device is this, when was it launched, and at what price?

Order of precedence:
  1. A catalog entry chosen by the seller (most reliable)
  2. Seller-typed brand/model that exactly matches the catalog
  3. Seller-provided release year + launch price (any device, any age)
  4. AI identification from the photos (done in the same request as damage detection)
If none of these work the request is rejected with a clear message. The service never
invents a device or a price.

The AI identification is also used to check that the photos show an electronic device and
that it looks like the model the seller claims.
"""

from __future__ import annotations

import logging
from datetime import date
from typing import Any

from app.core.errors import ValidationFailed
from app.services import catalog

logger = logging.getLogger(__name__)


def infer_tier(category: str, launch_price: float) -> str:
    if category == "smartphone":
        return "flagship" if launch_price >= 55000 else "midrange" if launch_price >= 20000 else "budget"
    if category == "tv":
        return "flagship" if launch_price >= 80000 else "midrange" if launch_price >= 25000 else "budget"
    return "flagship" if launch_price >= 60000 else "midrange"


def _from_catalog(device: catalog.CatalogDevice, launch_price_override: float | None) -> dict[str, Any]:
    return {
        "source": "catalog",
        "catalog_id": device.id,
        "brand": device.brand,
        "model": device.model,
        "display_name": device.display_name,
        "category": device.category,
        "tier": device.tier,
        "release_year": device.release_year,
        "launch_price": float(launch_price_override or device.launch_price),
        "support_years": device.support_years,
    }


def resolve(
    *,
    ai: dict[str, Any] | None = None,
    catalog_id: str | None = None,
    brand: str | None = None,
    model: str | None = None,
    category: str | None = None,
    release_year: int | None = None,
    launch_price: float | None = None,
) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Return (device, extra authenticity checks).

    `ai` is the identification produced by the inspection backend from the photos (or None).
    """
    checks: list[dict[str, Any]] = []
    device: dict[str, Any] | None = None

    if catalog_id:
        found = catalog.get_device(catalog_id)
        if not found:
            raise ValidationFailed("Unknown device selected. Search the catalog again.")
        device = _from_catalog(found, launch_price)
    elif model and (found := catalog.resolve(brand, model)):
        device = _from_catalog(found, launch_price)
    elif release_year and launch_price:
        cat = category or "smartphone"
        name = " ".join(p for p in (brand, model) if p) or "Device"
        device = {
            "source": "seller_provided",
            "catalog_id": None,
            "brand": brand or "",
            "model": model or "",
            "display_name": name,
            "category": cat,
            "tier": infer_tier(cat, launch_price),
            "release_year": release_year,
            "launch_price": float(launch_price),
            "support_years": None,
        }

    if ai is not None:
        if ai.get("is_electronic_device") is False:
            raise ValidationFailed(
                "The photos don't appear to show a phone, tablet, laptop, smartwatch or TV. "
                "Upload clear photos of the device itself."
            )
        checks.append(
            {"check": "subject", "status": "pass", "detail": "Photos show an electronic device.", "image_index": None}
        )
        ai_conf = float(ai.get("confidence") or 0)
        ai_name = f"{ai.get('brand', '')} {ai.get('model', '')}".strip()

        if device is None and ai_conf >= 0.5 and ai.get("model"):
            matched = catalog.resolve(ai.get("brand"), ai.get("model"))
            if matched:
                device = _from_catalog(matched, launch_price)
                device["source"] = "ai_identified"
            elif ai.get("release_year") and ai.get("launch_price_inr"):
                cat = ai.get("category") if ai.get("category") in catalog.CATEGORIES else "smartphone"
                device = {
                    "source": "ai_estimate",
                    "catalog_id": None,
                    "brand": ai.get("brand", ""),
                    "model": ai.get("model", ""),
                    "display_name": ai_name,
                    "category": cat,
                    "tier": infer_tier(cat, float(ai["launch_price_inr"])),
                    "release_year": int(ai["release_year"]),
                    "launch_price": float(launch_price or ai["launch_price_inr"]),
                    "support_years": None,
                }
            if device:
                device["ai_confidence"] = round(ai_conf, 2)
                device["ai_evidence"] = ai.get("visual_evidence", "")
        elif device is not None and ai_conf >= 0.75 and ai.get("model"):
            claimed = catalog.normalize(device["display_name"])
            seen = catalog.normalize(ai_name)
            if claimed and seen and claimed not in seen and seen not in claimed:
                checks.append(
                    {
                        "check": "model_match",
                        "status": "warn",
                        "detail": f"Listed as {device['display_name']}, but the photos look like {ai_name}.",
                        "image_index": None,
                    }
                )
            else:
                checks.append(
                    {
                        "check": "model_match",
                        "status": "pass",
                        "detail": "Photos match the listed model.",
                        "image_index": None,
                    }
                )

    if device is None:
        raise ValidationFailed(
            "We couldn't identify this device. Pick it from the catalog, or enter its launch year and original launch price.",
            code="device_unidentified",
        )

    current_year = date.today().year
    if not (1995 <= int(device["release_year"]) <= current_year):
        raise ValidationFailed(f"Release year must be between 1995 and {current_year}.")
    if not (500 <= float(device["launch_price"]) <= 1_000_000):
        raise ValidationFailed("Launch price must be between INR 500 and INR 10,00,000.")
    return device, checks
