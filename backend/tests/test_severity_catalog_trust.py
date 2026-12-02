from __future__ import annotations

from app.services import catalog, severity, trust
from tests.conftest import crack, scratch


# --- severity -------------------------------------------------------------------------
def test_no_damage_is_grade_a_plus() -> None:
    result = severity.score(
        [{"label": "good", "confidence": 0.9, "box": {"x": 0, "y": 0, "w": 1, "h": 1}, "area_pct": 100}]
    )
    assert result["severity"] == 0
    assert severity.grade_for(0)["grade"] == "A+"


def test_any_crack_is_at_least_fair_and_a_functional_risk() -> None:
    result = severity.score([crack(x=0.05, y=0.05, w=0.05, h=0.02)])
    assert result["has_functional_risk"]
    assert result["severity"] >= severity.MIN_SEVERITY_WITH_CRACK
    assert severity.describe_detection(crack())["impact"] == "functional_risk"


def test_small_scratch_is_cosmetic_and_minor() -> None:
    result = severity.score([scratch()])
    assert not result["has_functional_risk"]
    assert 1 <= result["severity"] <= 2
    assert severity.describe_detection(scratch())["impact"] == "cosmetic"


def test_same_defect_in_two_photos_is_not_double_counted() -> None:
    one = severity.score([{**crack(w=0.6, h=0.6), "image_index": 0}])
    two = severity.score([{**crack(w=0.6, h=0.6), "image_index": 0}, {**crack(w=0.6, h=0.6), "image_index": 1}])
    assert two["severity"] - one["severity"] <= 2


def test_disclosure_check() -> None:
    assert severity.disclosure_check("good", 3)["accurate"]
    assert not severity.disclosure_check("like_new", 6)["accurate"]
    assert severity.disclosure_check(None, 6) is None


# --- catalog ----------------------------------------------------------------------------
def test_catalog_resolve_is_exact() -> None:
    assert catalog.resolve("Apple", "iPhone 6").model == "iPhone 6"
    assert catalog.resolve("apple", "iphone 6s").model == "iPhone 6s"
    assert catalog.resolve(None, "Apple iPhone 6 Plus").model == "iPhone 6 Plus"
    assert catalog.resolve("Samsung", "Galaxy S24+").model == "Galaxy S24+"
    assert catalog.resolve("Apple", "iPhone 99") is None


def test_catalog_search() -> None:
    results = catalog.search("iphone 6")
    assert results[0].model == "iPhone 6"
    assert all("6" in d.model for d in results)
    assert catalog.search("pixel", category="smartphone")
    assert catalog.search("   ") == []


# --- trust ------------------------------------------------------------------------------
def _report(status: str, accurate: bool | None) -> dict:
    analysis = {"authenticity": {"status": status}, "disclosure": None if accurate is None else {"accurate": accurate}}
    return {"analysis": analysis}


def test_new_seller_is_provisional() -> None:
    result = trust.compute([_report("verified", True)], [])
    assert result["level"] == "new" and result["provisional"]


def test_honest_seller_scores_higher_than_dishonest() -> None:
    honest = trust.compute([_report("verified", True)] * 8, [])
    dishonest = trust.compute([_report("suspicious", False)] * 8, [{"verdict": "supported"}] * 3)
    assert honest["score"] >= 85 and honest["level"] == "excellent"
    assert dishonest["score"] < 50 and dishonest["level"] == "low"
