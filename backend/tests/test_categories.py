"""Non-phone devices: TVs, laptops, tablets."""

from __future__ import annotations

import io

import numpy as np
import pytest
from PIL import Image

from app.services import authenticity, valuation
from tests.conftest import crack, signup, upload

YEAR = 2026
NO_DAMAGE = {"severity": 0, "cosmetic_severity": 0, "has_functional_risk": False}
CRACKED = {"severity": 8, "cosmetic_severity": 0, "has_functional_risk": True}


def dev(category: str, brand: str, year: int, price: float, tier: str = "midrange") -> dict:
    return {"category": category, "brand": brand, "release_year": year, "launch_price": price, "tier": tier}


@pytest.mark.parametrize(
    ("device", "low", "high"),
    [
        (dev("tv", "Xiaomi", 2018, 39999), 6000, 12000),  # 55" budget TV, 8 years old
        (dev("tv", "Sony", 2021, 100000, "flagship"), 30000, 45000),
        (dev("laptop", "Dell", 2019, 70000), 10000, 18000),
        (dev("laptop", "Apple", 2020, 92900, "flagship"), 30000, 45000),
        (dev("tablet", "Samsung", 2020, 55999, "flagship"), 12000, 20000),
        (dev("tablet", "Apple", 2014, 35900, "flagship"), 2500, 6000),
    ],
)
def test_non_phone_market_values_are_realistic(device: dict, low: int, high: int) -> None:
    value = valuation.valuate(device=device, severity=NO_DAMAGE, as_of_year=YEAR)["mint_value"]
    assert low <= value <= high, value


def test_cracked_tv_is_worth_roughly_its_parts() -> None:
    tv = dev("tv", "Xiaomi", 2018, 39999)
    mint = valuation.valuate(device=tv, severity=NO_DAMAGE, as_of_year=YEAR)
    cracked = valuation.valuate(device=tv, severity=CRACKED, as_of_year=YEAR)
    assert cracked["repair_label"] == "Panel replacement"
    assert cracked["recommended_price"] <= mint["mint_value"] * 0.2


def _grid_photo() -> tuple[Image.Image, bytes]:
    """A strong periodic pattern, like a photographed pixel grid."""
    yy, xx = np.mgrid[0:800, 0:800]
    arr = (127 + 120 * np.sin(xx * 0.9) * np.sin(yy * 0.9)).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(np.stack([arr] * 3, axis=2)).save(buf, format="JPEG", quality=95)
    data = buf.getvalue()
    img = Image.open(io.BytesIO(data))
    img.load()
    return img, data


def test_screen_pattern_is_expected_for_tvs_but_flagged_for_phones() -> None:
    img, data = _grid_photo()
    phone = authenticity.analyze_image(img, img.convert("RGB"), data, 0, "smartphone")
    tv = authenticity.analyze_image(img, img.convert("RGB"), data, 0, "tv")
    status = lambda rep: next(c["status"] for c in rep.checks if c["check"] == "screen_photo")  # noqa: E731
    assert status(phone) == "warn"
    assert status(tv) == "info"


def test_tv_inspection_end_to_end(client, detector) -> None:
    headers = signup(client)
    detector.per_image = [crack()]
    res = client.post(
        "/api/v1/inspections",
        json={
            "image_keys": upload(client, headers),
            "brand": "Samsung",
            "model": "Crystal 4K 55",
            "category": "tv",
            "release_year": 2021,
            "launch_price": 54990,
        },
        headers=headers,
    )
    assert res.status_code == 201, res.text
    report = res.json()
    assert report["device"]["category"] == "tv"
    assert report["explanation"]["usability_level"] == "high"
    assert "dead pixels" in report["explanation"]["limitations"]
    assert any(b["label"] == "Panel replacement" for b in report["valuation"]["breakdown"])

    found = client.get("/api/v1/catalog/devices", params={"q": "mi tv", "category": "tv"}).json()
    assert found and all(d["category"] == "tv" for d in found)
