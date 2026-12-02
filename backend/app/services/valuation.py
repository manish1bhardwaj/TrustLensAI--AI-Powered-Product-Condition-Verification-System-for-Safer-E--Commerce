"""Resale valuation: today's market value of a used device, adjusted for its condition.

Step 1 - market value in mint condition (age depreciation)
    value_mint = launch_price x retention(age)
    retention(age) = first-year retention x annual retention^(age-1) x obsolescence
    obsolescence   = 0.85 for every year beyond the software-support window (max 5 years)
  This is how a 2014 phone launched at INR 53,500 ends up worth ~INR 2,000-2,500 today
  instead of being priced off its launch price.

Step 2 - condition adjustment
    value = max(salvage, value_mint - repair cost - cosmetic penalty - risk penalty)
  * repair cost: a crack means a glass/display replacement. Parts for old devices are
    cheap, so the cost also decays with age (with a minimum labour+part cost).
  * cosmetic penalty: % of mint value based on scratch/stain severity.
  * salvage: a damaged device is still worth its parts.

Depreciation parameters are calibrated against typical Indian used-market prices and are
intentionally kept in one table so they can be tuned (or replaced by live market data).
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any

MAX_OBSOLETE_YEARS = 5
# Default share of value kept per year past the support window (overridden per category).
OBSOLESCENCE_RETENTION = 0.85


@dataclass(frozen=True)
class Profile:
    first_year: float  # share of launch price kept after the first year
    annual: float  # share kept per additional year
    support_years: int  # typical years of OS/security updates


# (category, brand group, tier) -> Profile. "*" is a wildcard.
_PROFILES: dict[tuple[str, str, str], Profile] = {
    ("smartphone", "apple", "flagship"): Profile(0.70, 0.84, 7),
    ("smartphone", "apple", "*"): Profile(0.65, 0.82, 6),
    ("smartphone", "major", "flagship"): Profile(0.60, 0.80, 5),
    ("smartphone", "*", "flagship"): Profile(0.55, 0.76, 4),
    ("smartphone", "*", "midrange"): Profile(0.55, 0.74, 3),
    ("smartphone", "*", "*"): Profile(0.50, 0.70, 3),
    ("tablet", "apple", "*"): Profile(0.72, 0.86, 7),
    ("tablet", "major", "*"): Profile(0.65, 0.84, 6),
    ("tablet", "*", "*"): Profile(0.60, 0.78, 4),
    ("laptop", "apple", "*"): Profile(0.75, 0.88, 8),
    # Laptops stay useful for years (Windows support follows the CPU generation).
    ("laptop", "*", "*"): Profile(0.62, 0.82, 7),
    ("smartwatch", "apple", "*"): Profile(0.60, 0.75, 5),
    ("smartwatch", "*", "*"): Profile(0.50, 0.70, 3),
    # TVs drop sharply in year one, then slowly: a working 5-8 year old panel still sells.
    # Support = years of smart-TV app/OS updates.
    ("tv", "major", "*"): Profile(0.65, 0.87, 8),
    ("tv", "*", "*"): Profile(0.60, 0.86, 8),
}

# Per category: obsolescence retention (phones/watches lose app support fastest; tablets,
# laptops and TVs stay useful for video and browsing), minimum value of a working unit, salvage (parts) floor, display repair.
_CATEGORY = {
    "smartphone": {"part_min": 500, "min_value": 1000, "salvage_min": 400, "screen_ratio": 0.22, "screen_min": 1200},
    "tablet": {
        "part_min": 800,
        "obsolescence": 0.92,
        "min_value": 1500,
        "salvage_min": 600,
        "screen_ratio": 0.25,
        "screen_min": 2500,
    },
    "laptop": {
        "part_min": 1500,
        "obsolescence": 0.92,
        "min_value": 5000,
        "salvage_min": 1500,
        "screen_ratio": 0.20,
        "screen_min": 6000,
    },
    "smartwatch": {"part_min": 500, "min_value": 800, "salvage_min": 300, "screen_ratio": 0.30, "screen_min": 2000},
    # A TV panel replacement typically costs 60-80% of a new set, so a cracked TV is
    # usually worth its parts (mainboard, power board, stand, remote).
    "tv": {
        "part_min": 1000,
        "obsolescence": 0.92,
        "min_value": 2000,
        "salvage_min": 800,
        "screen_ratio": 0.65,
        "screen_min": 6000,
    },
}

REPAIR_LABELS = {"tv": "Panel replacement", "laptop": "Display / lid replacement"}

# Brands that hold value better than average, per category.
_MAJOR_BRANDS = {
    "smartphone": {"samsung", "google"},
    "tablet": {"samsung"},
    "tv": {"samsung", "lg", "sony"},
}

# Cosmetic severity (0-10) -> share of mint value deducted.
_COSMETIC_PENALTY = [(0, 0.0), (2, 0.04), (4, 0.10), (7, 0.18), (10, 0.25)]


def _profile(category: str, brand: str, tier: str) -> Profile:
    b = brand.lower()
    group = "apple" if b == "apple" else ("major" if b in _MAJOR_BRANDS.get(category, set()) else "other")
    for key in ((category, group, tier), (category, group, "*"), (category, "*", tier), (category, "*", "*")):
        if key in _PROFILES:
            return _PROFILES[key]
    return _PROFILES[("smartphone", "*", "*")]


def _round_price(value: float) -> float:
    step = 50 if value < 20000 else 100
    return float(round(value / step) * step)


def market_value(
    *,
    launch_price: float,
    release_year: int,
    category: str = "smartphone",
    brand: str = "",
    tier: str = "midrange",
    support_years: int | None = None,
    as_of_year: int | None = None,
) -> dict[str, Any]:
    """Mint-condition used-market value today, with every factor exposed for display."""
    year = as_of_year or date.today().year
    age = max(0, year - release_year)
    profile = _profile(category, brand, tier)
    support = support_years or profile.support_years
    cat = _CATEGORY.get(category, _CATEGORY["smartphone"])

    # Age 0 = used but still the current generation: halfway between new and one year old.
    age_retention = (1 + profile.first_year) / 2 if age == 0 else profile.first_year * profile.annual ** (age - 1)
    years_unsupported = min(MAX_OBSOLETE_YEARS, max(0, age - support))
    obsolescence = cat.get("obsolescence", OBSOLESCENCE_RETENTION) ** years_unsupported

    raw = launch_price * age_retention * obsolescence
    value = _round_price(max(min(cat["min_value"], launch_price * 0.5), raw))
    return {
        "launch_price": round(launch_price, 2),
        "release_year": release_year,
        "age_years": age,
        "age_retention": round(age_retention, 4),
        "support_years": support,
        "years_unsupported": years_unsupported,
        "obsolescence_retention": round(obsolescence, 4),
        "mint_value": value,
    }


def _cosmetic_penalty_rate(cosmetic_severity: int) -> float:
    for max_sev, rate in _COSMETIC_PENALTY:
        if cosmetic_severity <= max_sev:
            return rate
    return _COSMETIC_PENALTY[-1][1]


def screen_repair_cost(launch_price: float, age: int, category: str) -> float:
    cat = _CATEGORY.get(category, _CATEGORY["smartphone"])
    return _round_price(max(cat["screen_min"], launch_price * cat["screen_ratio"] * 0.85**age))


def valuate(
    *,
    device: dict[str, Any],
    severity: dict[str, Any],
    market_price_override: float | None = None,
    as_of_year: int | None = None,
) -> dict[str, Any]:
    """Full valuation with a line-by-line breakdown the UI can show verbatim."""
    category = device.get("category", "smartphone")
    cat = _CATEGORY.get(category, _CATEGORY["smartphone"])
    market = market_value(
        launch_price=float(device["launch_price"]),
        release_year=int(device["release_year"]),
        category=category,
        brand=device.get("brand", ""),
        tier=device.get("tier", "midrange"),
        support_years=device.get("support_years"),
        as_of_year=as_of_year,
    )
    age = market["age_years"]

    breakdown: list[dict[str, Any]] = [
        {"label": f"Launch price ({market['release_year']})", "amount": market["launch_price"], "kind": "base"},
    ]
    if market_price_override:
        mint = _round_price(market_price_override)
        basis = "seller_market_price"
        breakdown.append({"label": "Seller-provided market price (mint condition)", "amount": mint, "kind": "subtotal"})
    else:
        mint = market["mint_value"]
        basis = "age_depreciation"
        age_loss = market["launch_price"] * (1 - market["age_retention"])
        breakdown.append(
            {
                "label": f"Age depreciation ({age} yr{'s' if age != 1 else ''})",
                "amount": -round(age_loss),
                "kind": "deduction",
            }
        )
        if market["years_unsupported"]:
            after_age = market["launch_price"] * market["age_retention"]
            breakdown.append(
                {
                    "label": f"Out of software support ({market['years_unsupported']} yr{'s' if market['years_unsupported'] != 1 else ''})",
                    "amount": -round(after_age * (1 - market["obsolescence_retention"])),
                    "kind": "deduction",
                }
            )
        breakdown.append({"label": "Market value in mint condition", "amount": mint, "kind": "subtotal"})

    repair = 0.0
    repair_label = REPAIR_LABELS.get(category, "Glass / display replacement")
    # Older callers only pass has_functional_risk; treat that as a crack.
    functional = set(severity.get("functional_labels") or (["crack"] if severity.get("has_functional_risk") else []))
    if functional & {"crack", "screen_defect"}:
        display = min(screen_repair_cost(market["launch_price"], age, category), mint)
        repair += display
        breakdown.append({"label": repair_label, "amount": -display, "kind": "deduction"})
    if "broken_part" in functional:
        part = _round_price(min(max(cat["part_min"], mint * 0.12), max(0.0, mint - repair)))
        if part:
            repair += part
            breakdown.append({"label": "Broken / missing part repair", "amount": -part, "kind": "deduction"})

    cosmetic_rate = _cosmetic_penalty_rate(int(severity.get("cosmetic_severity", 0)))
    cosmetic = _round_price(mint * cosmetic_rate)
    if cosmetic:
        breakdown.append(
            {"label": f"Cosmetic wear ({round(cosmetic_rate * 100)}%)", "amount": -cosmetic, "kind": "deduction"}
        )

    # Extra uncertainty for badly damaged units (hidden damage is likely).
    risk = _round_price(mint * 0.10) if severity.get("severity", 0) >= 8 else 0.0
    if risk:
        breakdown.append({"label": "Hidden-damage risk (major damage)", "amount": -risk, "kind": "deduction"})

    salvage = _round_price(max(cat["salvage_min"], mint * 0.12))
    value = mint - repair - cosmetic - risk
    floored = value < salvage
    recommended = _round_price(max(salvage, value))
    if floored:
        breakdown.append(
            {
                "label": "Raised to parts (salvage) value",
                "amount": recommended - _round_price(value),
                "kind": "adjustment",
            }
        )

    spread = 0.10 if (severity.get("has_functional_risk") or basis != "age_depreciation") else 0.07
    low = _round_price(max(salvage, recommended * (1 - spread)))
    high = _round_price(min(mint, recommended * (1 + spread))) if recommended < mint else recommended
    high = max(high, recommended)

    return {
        "currency": "INR",
        "basis": basis,
        "launch_price": market["launch_price"],
        "release_year": market["release_year"],
        "age_years": age,
        "years_unsupported": market["years_unsupported"],
        "mint_value": mint,
        "repair_cost": repair,
        "repair_label": repair_label,
        "cosmetic_penalty": cosmetic,
        "risk_penalty": risk,
        "salvage_value": salvage,
        "recommended_price": recommended,
        "price_range": {"low": low, "high": high},
        "discount_from_mint_pct": round((1 - recommended / mint) * 100, 1) if mint else 0.0,
        "breakdown": breakdown,
    }
