from __future__ import annotations

import io

from PIL import Image

from app.services import authenticity
from tests.conftest import photo_bytes


def _load(data: bytes) -> tuple[Image.Image, Image.Image]:
    original = Image.open(io.BytesIO(data))
    original.load()
    return original, original.convert("RGB")


def test_blank_and_tiny_images_fail_quality_gate() -> None:
    assert authenticity.quality_issues(Image.new("RGB", (800, 800), "white"), 320)
    assert authenticity.quality_issues(Image.open(io.BytesIO(photo_bytes(1, size=(200, 200)))), 320)
    assert authenticity.quality_issues(Image.open(io.BytesIO(photo_bytes(1))), 320) == []


def test_reused_photo_from_another_seller_fails() -> None:
    data = photo_bytes(3)
    original, oriented = _load(data)
    rep = authenticity.analyze_image(original, oriented, data, 0)
    authenticity.duplicate_checks(
        [rep], [{"report_id": 7, "user_id": 99, "phash": rep.phash}], owner_id=1, max_distance=6
    )
    summary = authenticity.summarize([rep], None)
    assert any(c["check"] == "reuse" and c["status"] == "fail" for c in summary["checks"])
    assert summary["status"] == "suspicious"


def test_unique_photo_passes_and_reports_skipped_checks_honestly() -> None:
    data = photo_bytes(4)
    original, oriented = _load(data)
    rep = authenticity.analyze_image(original, oriented, data, 0)
    authenticity.duplicate_checks([rep], [], owner_id=1, max_distance=6)
    summary = authenticity.summarize([rep], None)
    statuses = {c["check"]: c["status"] for c in summary["checks"]}
    assert statuses["reuse"] == "pass"
    assert statuses["subject"] == "skipped"  # no vision model configured -> not claimed
    assert statuses["metadata"] == "info"  # synthetic image has no EXIF
    assert summary["status"] == "verified"


def test_png_skips_jpeg_only_edit_analysis() -> None:
    data = photo_bytes(5, fmt="PNG")
    original, oriented = _load(data)
    rep = authenticity.analyze_image(original, oriented, data, 0)
    assert any(c["check"] == "edits" and c["status"] == "skipped" for c in rep.checks)
