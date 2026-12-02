"""Device reference catalog: search and resolution of brand/model text to known devices."""

from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path

CATEGORIES = ("smartphone", "tablet", "laptop", "smartwatch", "tv")
TIERS = ("flagship", "midrange", "budget")

_DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "devices.json"


@dataclass(frozen=True)
class CatalogDevice:
    id: str
    brand: str
    model: str
    category: str
    release_year: int
    launch_price: float
    tier: str
    support_years: int | None = None

    @property
    def display_name(self) -> str:
        # "Apple iPhone 6" but not "OnePlus OnePlus 7"
        return self.model if self.model.lower().startswith(self.brand.lower()) else f"{self.brand} {self.model}"

    def to_dict(self) -> dict:
        data = asdict(self)
        data["display_name"] = self.display_name
        return data


def normalize(text: str) -> str:
    text = text.lower().replace("+", " plus ")
    text = re.sub(r"[^a-z0-9 ]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def _slug(brand: str, model: str) -> str:
    return re.sub(r"\s+", "-", normalize(f"{brand} {model}"))


@lru_cache
def load_catalog() -> tuple[CatalogDevice, ...]:
    raw = json.loads(_DATA_FILE.read_text(encoding="utf-8"))
    devices = []
    for entry in raw["devices"]:
        devices.append(
            CatalogDevice(
                id=_slug(entry["brand"], entry["model"]),
                brand=entry["brand"],
                model=entry["model"],
                category=entry["category"],
                release_year=int(entry["release_year"]),
                launch_price=float(entry["launch_price"]),
                tier=entry.get("tier", "midrange"),
                support_years=entry.get("support_years"),
            )
        )
    ids = [d.id for d in devices]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate device ids in catalog")
    return tuple(devices)


def get_device(device_id: str) -> CatalogDevice | None:
    return next((d for d in load_catalog() if d.id == device_id), None)


def _search_key(device: CatalogDevice) -> str:
    return normalize(f"{device.brand} {device.model}")


def search(query: str, limit: int = 10, category: str | None = None) -> list[CatalogDevice]:
    """Token-based search: every query token must appear in the device's brand + model."""
    tokens = normalize(query).split()
    if not tokens:
        return []
    results = []
    for device in load_catalog():
        if category and device.category != category:
            continue
        key = _search_key(device)
        key_tokens = key.split()
        if all(any(kt.startswith(t) for kt in key_tokens) for t in tokens):
            # Rank: exact model match first, then newer devices.
            exact = normalize(device.model) == normalize(query) or key == normalize(query)
            results.append((0 if exact else 1, -device.release_year, device))
    results.sort(key=lambda r: (r[0], r[1], r[2].model))
    return [r[2] for r in results[:limit]]


def resolve(brand: str | None, model: str | None) -> CatalogDevice | None:
    """Exact (normalized) match of free-text brand/model against the catalog.

    Deliberately strict: "iPhone 6" must not resolve to "iPhone 6s" because that would
    silently change the launch year and price used for valuation.
    """
    if not model:
        return None
    model_n = normalize(model)
    brand_n = normalize(brand or "")
    for device in load_catalog():
        if brand_n and normalize(device.brand) != brand_n and not model_n.startswith(normalize(device.brand)):
            continue
        candidates = {normalize(device.model), _search_key(device)}
        if model_n in candidates or f"{brand_n} {model_n}".strip() in candidates:
            return device
    return None
