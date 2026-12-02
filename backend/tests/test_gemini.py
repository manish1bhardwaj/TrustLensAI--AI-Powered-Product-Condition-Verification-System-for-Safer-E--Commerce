"""Gemini inspector, device resolution from AI identification and chat, with HTTP mocked."""

from __future__ import annotations

import json

import httpx
import numpy as np
import pytest
from PIL import Image

from app.core.config import Settings
from app.core.errors import ServiceUnavailable, ValidationFailed
from app.services import chat, device, severity, valuation
from app.services.detection import build_detector
from app.services.detection.base import make_detection
from app.services.detection.gemini_detector import GeminiDetector
from app.services.llm import LLMClient
from tests.conftest import signup, upload

IMAGE = Image.new("RGB", (64, 64), "gray")


def settings(**kw: object) -> Settings:
    base = {"environment": "test", "secret_key": "x" * 40, "llm_provider": "gemini", "gemini_api_key": "test-key"}
    return Settings(**{**base, **kw})


def gemini(responses: list[httpx.Response | dict | str], **kw: object) -> tuple[LLMClient, list[httpx.Request]]:
    """LLM client whose HTTP calls return `responses` in order (dict/str become a 200 reply)."""
    calls: list[httpx.Request] = []
    queue = list(responses)

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        item = queue.pop(0)
        if isinstance(item, httpx.Response):
            return item
        text = item if isinstance(item, str) else json.dumps(item)
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": text}]}}]})

    client = LLMClient(settings(**kw))
    client._http = httpx.Client(transport=httpx.MockTransport(handler))
    return client, calls


def reply(defects: list[dict] | None = None, **device_overrides: object) -> dict:
    dev = {
        "category": "smartphone",
        "brand": "Apple",
        "model": "iPhone 6",
        "release_year": 2014,
        "launch_price_inr": 53500,
        "confidence": 0.9,
        "visual_evidence": "round home button",
    }
    return {"is_electronic_device": True, "device": {**dev, **device_overrides}, "defects": defects or []}


# --- Inspector ---------------------------------------------------------------------------
def test_one_request_covers_all_photos_and_parses_boxes() -> None:
    defects = [
        {
            "photo": 2,
            "label": "crack",
            "surface": "screen",
            "box_2d": [100, 200, 600, 700],
            "confidence": 0.92,
            "description": "spiderweb crack from bottom-left",
        },
        {"photo": 1, "label": "Screen Defect", "surface": "screen", "box_2d": [0, 0, 100, 100], "confidence": 0.8},
        {"photo": 1, "label": "scratch", "box_2d": [10, 10, 20, 20], "confidence": 0.2},  # below threshold
        {"photo": 9, "label": "dent", "box_2d": [10, 10, 20, 20], "confidence": 0.9},  # no such photo
        {"photo": 1, "label": "reflection", "box_2d": [10, 10, 20, 20], "confidence": 0.9},  # not a defect
    ]
    llm, calls = gemini([reply(defects)])
    result = GeminiDetector(llm).inspect([IMAGE, IMAGE], hint="Apple iPhone 6")

    assert len(calls) == 1
    body = json.loads(calls[0].content)
    texts = [p.get("text") for p in body["contents"][0]["parts"]]
    assert "Photo 1:" in texts and "Photo 2:" in texts
    assert "Apple iPhone 6" in texts[0]
    assert body["generationConfig"]["responseMimeType"] == "application/json"

    dets = result["detections"]
    assert [d["label"] for d in dets] == ["crack", "screen_defect"]
    crack = dets[0]
    assert crack["image_index"] == 1 and crack["surface"] == "screen"
    assert crack["box"] == {"x": 0.2, "y": 0.1, "w": 0.5, "h": 0.5}
    assert crack["description"] == "spiderweb crack from bottom-left"
    assert result["identification"]["model"] == "iPhone 6"
    json.dumps(result)  # storable as JSON


def test_falls_back_to_next_model_when_quota_is_exhausted() -> None:
    llm, calls = gemini([httpx.Response(429), reply()])
    GeminiDetector(llm).inspect([IMAGE])
    assert "gemini-flash-latest" in str(calls[0].url)
    assert "gemini-flash-lite-latest" in str(calls[1].url)


def test_clear_error_when_every_model_is_over_quota() -> None:
    llm, _ = gemini([httpx.Response(429)] * 3)
    with pytest.raises(ServiceUnavailable) as exc:
        GeminiDetector(llm).inspect([IMAGE])
    assert exc.value.code == "ai_quota_exhausted"


def test_missing_api_key_is_refused_not_reported_as_no_damage() -> None:
    with pytest.raises(ServiceUnavailable) as exc:
        build_detector(settings(llm_provider="none", gemini_api_key=""))
    assert exc.value.code == "detector_not_configured"
    assert "aistudio.google.com" in exc.value.message


def test_detections_are_plain_floats() -> None:
    det = make_detection(
        label="crack", confidence=np.float32(0.9), x=np.float32(0.1), y=0.2, w=0.3, h=0.4, image_index=0
    )
    json.dumps(det)
    assert type(det["box"]["x"]) is float


# --- New damage types ---------------------------------------------------------------------
def _det(label: str, surface: str | None = None) -> dict:
    return {
        "label": label,
        "confidence": 0.9,
        "box": {"x": 0.3, "y": 0.3, "w": 0.2, "h": 0.2},
        "area_pct": 4.0,
        "surface": surface,
    }


def test_screen_defects_and_broken_parts_are_functional_and_priced() -> None:
    sev = severity.score([_det("screen_defect", "screen"), _det("broken_part", "keyboard")])
    assert sev["functional_labels"] == ["broken_part", "screen_defect"]
    assert sev["severity"] >= severity.MIN_SEVERITY_WITH_CRACK

    laptop = {"category": "laptop", "brand": "Dell", "release_year": 2021, "launch_price": 70000, "tier": "midrange"}
    result = valuation.valuate(device=laptop, severity=sev, as_of_year=2026)
    labels = [b["label"] for b in result["breakdown"]]
    assert "Display / lid replacement" in labels and "Broken / missing part repair" in labels

    note = severity.describe_detection({**_det("broken_part", "keyboard"), "description": "two keys missing"})["note"]
    assert note == "Two keys missing. Check that it still works; budget for a repair."
    generic = severity.describe_detection(_det("broken_part", "keyboard"))["note"]
    assert generic.startswith("Broken or missing part on the keyboard area.")


def test_surface_from_inspector_drives_location() -> None:
    assert severity.location_of({"x": 0.0, "y": 0.0, "w": 0.1, "h": 0.1}, "screen")[0] == "screen"
    back = severity.score([_det("scratch", "back")])["severity"]
    screen = severity.score([_det("scratch", "screen")])["severity"]
    assert screen >= back


# --- Device resolution from AI identification -----------------------------------------
def ident(**kw: object) -> dict:
    data = reply(**kw)
    return {"is_electronic_device": data["is_electronic_device"], **data["device"]}


def test_ai_identification_prefers_catalog_data() -> None:
    resolved, checks = device.resolve(ai=ident(launch_price_inr=99999))
    assert resolved["source"] == "ai_identified" and resolved["launch_price"] == 53500
    assert checks[0] == {
        "check": "subject",
        "status": "pass",
        "detail": "Photos show an electronic device.",
        "image_index": None,
    }


def test_ai_estimate_for_device_missing_from_catalog() -> None:
    resolved, _ = device.resolve(
        ai=ident(brand="LG", model="OLED55C1", category="tv", release_year=2021, launch_price_inr=169990)
    )
    assert resolved["source"] == "ai_estimate" and resolved["category"] == "tv"


def test_non_device_photos_rejected_and_model_mismatch_flagged() -> None:
    with pytest.raises(ValidationFailed):
        device.resolve(ai={"is_electronic_device": False}, catalog_id="apple-iphone-13")
    _, checks = device.resolve(ai=ident(confidence=0.95), catalog_id="apple-iphone-15-pro")
    mismatch = next(c for c in checks if c["check"] == "model_match")
    assert mismatch["status"] == "warn" and "iPhone 6" in mismatch["detail"]


def test_low_confidence_ai_does_not_guess() -> None:
    with pytest.raises(ValidationFailed):
        device.resolve(ai=ident(confidence=0.3))


def test_inspection_uses_ai_identity_in_one_call(client, detector) -> None:
    headers = signup(client)
    detector.identification = ident()
    res = client.post("/api/v1/inspections", json={"image_keys": upload(client, headers, (1, 2))}, headers=headers)
    assert res.status_code == 201, res.text
    assert res.json()["device"]["display_name"] == "Apple iPhone 6"
    assert detector.calls == 1


# --- Chat -------------------------------------------------------------------------------
VIEW = {
    "device": {"display_name": "Apple iPhone 6", "release_year": 2014, "category": "smartphone"},
    "condition": {"grade": "A", "grade_label": "Excellent", "severity": 1, "detections": []},
    "valuation": {"recommended_price": 2300},
    "explanation": {"price": "Fair price: ₹2,200 - ₹2,400.", "headline": "Excellent"},
}


def test_chat_uses_llm_and_falls_back_to_rules() -> None:
    llm, calls = gemini(["It is fairly priced at about ₹2,300."])
    assert chat.answer("Is it worth it?", VIEW, llm) == {
        "answer": "It is fairly priced at about ₹2,300.",
        "source": "ai",
    }
    assert "Apple iPhone 6" in json.loads(calls[0].content)["contents"][0]["parts"][0]["text"]

    failing, _ = gemini([httpx.Response(500)] * 3)
    assert chat.answer("What price is fair?", VIEW, failing)["source"] == "rules"


def test_openai_chat_request_format() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["authorization"].startswith("Bearer sk-")
        return httpx.Response(200, json={"choices": [{"message": {"content": "Yes."}}]})

    llm = LLMClient(settings(llm_provider="openai", gemini_api_key="", openai_api_key="sk-" + "a" * 45))
    llm._http = httpx.Client(transport=httpx.MockTransport(handler))
    assert chat.answer("Is it fair?", VIEW, llm)["source"] == "ai"


def test_placeholder_openai_key_does_not_enable_llm() -> None:
    assert not settings(llm_provider="none", gemini_api_key="", openai_api_key="placeholder-key-123").llm_enabled


def test_timeout_moves_on_to_next_model() -> None:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        if len(calls) == 1:
            raise httpx.ReadTimeout("slow model", request=request)
        body = {"candidates": [{"content": {"parts": [{"text": json.dumps(reply())}]}}]}
        return httpx.Response(200, json=body)

    llm = LLMClient(settings())
    llm._http = httpx.Client(transport=httpx.MockTransport(handler))
    assert GeminiDetector(llm).inspect([IMAGE])["identification"]["model"] == "iPhone 6"
    assert "gemini-flash-lite-latest" in calls[1]


def test_momentary_overload_is_retried_on_same_model() -> None:
    llm, calls = gemini([httpx.Response(503), reply()])
    llm.retry_delay_seconds = 0
    GeminiDetector(llm).inspect([IMAGE])
    assert len(calls) == 2 and all("gemini-flash-latest" in str(c.url) for c in calls)


def test_quota_message_only_when_every_model_is_over_quota() -> None:
    llm, _ = gemini([httpx.Response(429), httpx.Response(500), httpx.Response(500)])
    with pytest.raises(ServiceUnavailable) as exc:
        GeminiDetector(llm).inspect([IMAGE])
    assert exc.value.code == "service_unavailable"


def test_inspector_extent_drives_grade() -> None:
    shattered = {**_det("crack", "screen"), "extent": "severe"}
    chip = {**_det("crack", "screen"), "extent": "minor"}
    assert severity.grade_for(severity.score([shattered])["severity"])["grade"] == "D"
    assert severity.grade_for(severity.score([chip])["severity"])["grade"] == "C"
    heavy_scratches = {**_det("scratch", "back"), "extent": "moderate"}
    assert severity.score([heavy_scratches])["cosmetic_severity"] == 3


def test_extent_is_parsed_and_validated() -> None:
    defects = [
        {"photo": 1, "label": "crack", "box_2d": [0, 0, 500, 500], "confidence": 0.9, "extent": "severe"},
        {"photo": 1, "label": "dent", "box_2d": [0, 0, 100, 100], "confidence": 0.9, "extent": "huge"},
    ]
    llm, _ = gemini([reply(defects)])
    dets = GeminiDetector(llm).inspect([IMAGE])["detections"]
    assert [d["extent"] for d in dets] == ["severe", None]


def test_malformed_reply_is_retried() -> None:
    llm, calls = gemini(["{not json", reply()])
    assert GeminiDetector(llm).inspect([IMAGE])["identification"]["model"] == "iPhone 6"
    assert len(calls) == 2


def test_empty_or_blocked_reply_moves_to_next_model() -> None:
    blocked = httpx.Response(200, json={"candidates": [{"finishReason": "SAFETY"}]})
    llm, calls = gemini([blocked, reply()])
    GeminiDetector(llm).inspect([IMAGE])
    assert "gemini-flash-lite-latest" in str(calls[1].url)


# --- Disputes ---------------------------------------------------------------------------
def _original(grade: str = "C", sev: int = 6, labels: tuple[str, ...] = ("crack",)) -> dict:
    return {
        "device": {
            "category": "smartphone",
            "brand": "Xiaomi",
            "model": "Redmi Note 7",
            "display_name": "Redmi Note 7",
            "release_year": 2019,
            "launch_price": 9999,
            "tier": "budget",
        },
        "ai_identification": {"category": "smartphone", "brand": "Xiaomi", "model": "Redmi Note 7", "confidence": 0.9},
        "condition": {"grade": grade, "severity": sev, "detections": [{"label": label} for label in labels]},
        "valuation": {"recommended_price": 3000},
    }


def test_dispute_with_photos_of_another_device_is_inconclusive() -> None:
    from app.services import disputes

    result = disputes.evaluate(
        original=_original(),
        new_detections=[{**_det("crack", "screen"), "extent": "severe"}],
        new_hashes=[],
        listing_hashes=[],
        max_hash_distance=6,
        new_identification={"category": "smartphone", "brand": "Apple", "model": "iPhone 6", "confidence": 0.9},
    )
    assert result["verdict"] == "inconclusive" and "different device" in " ".join(result["evidence"])

    variant = disputes.different_device(
        _original(), {"brand": "Xiaomi", "model": "Redmi Note 7 Pro", "confidence": 0.9}
    )
    assert variant is None  # model variants are not treated as a different device


def test_dispute_grade_worsening_counts_as_partial() -> None:
    from app.services import disputes

    result = disputes.evaluate(
        original=_original("C", 7),
        new_detections=[{**_det("crack", "screen"), "extent": "severe"}],
        new_hashes=[],
        listing_hashes=[],
        max_hash_distance=6,
        new_identification={"brand": "Xiaomi", "model": "Redmi Note 7", "confidence": 0.9},
    )
    assert result["verdict"] == "partially_supported" and result["suggested_refund"] >= 0
