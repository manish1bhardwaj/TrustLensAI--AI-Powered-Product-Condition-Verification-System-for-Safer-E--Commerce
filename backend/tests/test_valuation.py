"""Pricing behaviour, including the old-device case (a 2014 phone priced in 2026)."""

from __future__ import annotations

import pytest

from app.services import catalog, valuation

YEAR = 2026
NO_DAMAGE = {"severity": 0, "cosmetic_severity": 0, "has_functional_risk": False}
CRACKED = {"severity": 6, "cosmetic_severity": 0, "has_functional_risk": True}


def device(model_id: str) -> dict:
    d = catalog.get_device(model_id)
    assert d, model_id
    return {
        "brand": d.brand,
        "category": d.category,
        "tier": d.tier,
        "release_year": d.release_year,
        "launch_price": d.launch_price,
        "support_years": d.support_years,
    }


@pytest.mark.parametrize(
    ("model_id", "low", "high"),
    [
        # Realistic Indian used-market ranges for a mint unit in 2026.
        ("apple-iphone-6", 1500, 3500),
        ("apple-iphone-5s", 1200, 3000),
        ("samsung-galaxy-s5", 1000, 2500),
        ("apple-iphone-11", 10000, 20000),
        ("apple-iphone-13", 22000, 35000),
        ("apple-iphone-15-pro", 55000, 75000),
        ("samsung-galaxy-s21", 12000, 22000),
    ],
)
def test_mint_market_value_is_realistic_for_device_age(model_id: str, low: int, high: int) -> None:
    result = valuation.valuate(device=device(model_id), severity=NO_DAMAGE, as_of_year=YEAR)
    assert low <= result["mint_value"] <= high, result["mint_value"]


def test_old_device_is_not_priced_from_launch_price() -> None:
    result = valuation.valuate(device=device("apple-iphone-6"), severity=NO_DAMAGE, as_of_year=YEAR)
    assert result["age_years"] == 12
    assert result["years_unsupported"] > 0
    assert result["recommended_price"] < result["launch_price"] * 0.1


def test_value_decreases_with_age() -> None:
    values = [
        valuation.market_value(
            launch_price=80000, release_year=YEAR - age, brand="Apple", tier="flagship", as_of_year=YEAR
        )["mint_value"]
        for age in range(0, 14)
    ]
    assert values == sorted(values, reverse=True)
    assert values[-1] >= 1000  # a working phone never drops below the category minimum


def test_crack_deducts_repair_but_never_below_salvage_or_above_mint() -> None:
    for model_id in ("apple-iphone-6", "apple-iphone-13", "apple-iphone-17-pro"):
        mint = valuation.valuate(device=device(model_id), severity=NO_DAMAGE, as_of_year=YEAR)
        cracked = valuation.valuate(device=device(model_id), severity=CRACKED, as_of_year=YEAR)
        assert cracked["repair_cost"] > 0
        assert cracked["salvage_value"] <= cracked["recommended_price"] < mint["recommended_price"]
        assert (
            cracked["price_range"]["low"]
            <= cracked["recommended_price"]
            <= cracked["price_range"]["high"]
            <= mint["mint_value"]
        )


def test_old_device_repair_cost_reflects_cheap_parts() -> None:
    old = valuation.valuate(device=device("apple-iphone-6"), severity=CRACKED, as_of_year=YEAR)
    new = valuation.valuate(device=device("apple-iphone-15-pro"), severity=CRACKED, as_of_year=YEAR)
    assert old["repair_cost"] < 3000 < new["repair_cost"]


def test_market_price_override_is_used_as_mint_value() -> None:
    result = valuation.valuate(
        device=device("apple-iphone-13"), severity=NO_DAMAGE, market_price_override=31000, as_of_year=YEAR
    )
    assert result["basis"] == "seller_market_price"
    assert result["mint_value"] == 31000


def test_breakdown_adds_up_to_recommended_price() -> None:
    sev = {"severity": 6, "cosmetic_severity": 3, "has_functional_risk": True}
    result = valuation.valuate(device=device("apple-iphone-13"), severity=sev, as_of_year=YEAR)
    total = result["mint_value"] + sum(
        b["amount"]
        for b in result["breakdown"]
        if b["kind"] in ("deduction", "adjustment") and "depreciation" not in b["label"] and "support" not in b["label"]
    )
    assert abs(total - result["recommended_price"]) <= 100
