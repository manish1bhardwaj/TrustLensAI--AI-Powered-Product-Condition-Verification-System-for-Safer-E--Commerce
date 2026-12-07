"""Memory-bounded decoding: photos are never held at full resolution."""

from __future__ import annotations

import io

import pytest
from PIL import Image

from app.core import memory
from app.core.errors import ValidationFailed
from app.services import authenticity, imaging, storage


def _jpeg(size: tuple[int, int], orientation: int | None = None) -> bytes:
    exif = Image.Exif()
    exif[0x010F] = "TestMake"
    exif[0x0110] = "TestPhone"
    if orientation:
        exif[0x0112] = orientation
    buf = io.BytesIO()
    Image.radial_gradient("L").resize(size).convert("RGB").save(buf, format="JPEG", exif=exif.tobytes())
    return buf.getvalue()


def test_large_jpeg_is_decoded_straight_to_working_size() -> None:
    photo = imaging.decode(_jpeg((5000, 3000), orientation=6), 2048)
    assert max(photo.image.size) == 2048
    assert photo.image.mode == "RGB"
    assert photo.image.height > photo.image.width  # EXIF rotation applied
    assert photo.size == (3000, 5000)  # full size, after rotation
    assert photo.format == "JPEG"
    assert photo.exif.get(0x010F) == "TestMake"


def test_small_photo_is_left_at_its_size() -> None:
    photo = imaging.decode(_jpeg((800, 600)), 2048)
    assert photo.image.size == (800, 600) == photo.size


def test_quality_gate_uses_full_size_not_working_copy() -> None:
    wide = imaging.decode(_jpeg((4000, 400)), 2048)  # working copy is only ~205 px tall
    assert authenticity.quality_issues(wide.image, 320, wide.size) == []
    narrow = imaging.decode(_jpeg((4000, 300)), 2048)
    assert authenticity.quality_issues(narrow.image, 320, narrow.size)


def test_camera_metadata_survives_downscaled_decode() -> None:
    rep = authenticity.analyze_image(imaging.decode(_jpeg((5000, 3000)), 2048), 0)
    meta = next(c for c in rep.checks if c["check"] == "metadata")
    assert meta["status"] == "pass" and "TestMake" in meta["detail"]
    assert next(c for c in rep.checks if c["check"] == "edits")["status"] in ("pass", "warn")


def test_huge_png_is_rejected_but_huge_jpeg_is_accepted() -> None:
    side = 5000  # 25 MP, above the full-decode cap
    buf = io.BytesIO()
    Image.new("RGB", (side, side), "gray").save(buf, format="PNG")
    with pytest.raises(ValidationFailed, match="too large"):
        storage.validate_image_bytes(buf.getvalue(), "big.png")
    assert storage.validate_image_bytes(_jpeg((side, side)), "big.jpg") == ".jpg"


def test_memory_helpers_are_safe_everywhere() -> None:
    memory.configure()
    memory.release()
