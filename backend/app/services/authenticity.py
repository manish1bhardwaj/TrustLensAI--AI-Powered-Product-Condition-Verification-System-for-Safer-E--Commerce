"""Image authenticity and fraud signals.

Every check reports what it actually measured; nothing is assumed to pass. Checks:

* quality       - resolution / blank image (hard requirement)
* reuse         - perceptual hash (pHash) compared with every photo already on the
                  platform: catches stolen photos and the same photos re-used for
                  another listing
* metadata      - EXIF camera info and editing-software signatures
* edits         - JPEG error-level consistency (ELA); splices recompress differently
* screen_photo  - moiré peaks in the frequency spectrum (photo of a screen)
* subject       - is it actually an electronic device (needs a vision LLM; skipped otherwise)

The forensic checks are heuristics and only ever raise a "warn" for human review; the
duplicate check is the one strong signal and can fail an image.
"""

from __future__ import annotations

import io
from dataclasses import dataclass, field
from typing import Any

import imagehash
import numpy as np
from PIL import ExifTags, Image, ImageChops

from app.services.imaging import Photo

EDITING_SOFTWARE = (
    "photoshop",
    "gimp",
    "canva",
    "picsart",
    "lightroom",
    "snapseed",
    "pixlr",
    "facetune",
    "afterlight",
    "fotor",
)

STATUS_WEIGHT = {"fail": 45, "warn": 15}


@dataclass
class ImageReport:
    index: int
    phash: str
    width: int
    height: int
    checks: list[dict[str, Any]] = field(default_factory=list)

    def add(self, check: str, status: str, detail: str) -> None:
        self.checks.append({"check": check, "status": status, "detail": detail, "image_index": self.index})


def quality_issues(image: Image.Image, min_side: int, full_size: tuple[int, int] | None = None) -> list[str]:
    """`full_size` is the photo's real size when `image` is a downscaled working copy."""
    issues = []
    width, height = full_size or image.size
    if min(width, height) < min_side:
        issues.append(f"resolution {width}x{height} is too low (minimum {min_side}px on the short side)")
    gray = np.asarray(image.convert("L").resize((256, 256)), dtype=np.float32)
    if float(gray.std()) < 8.0:
        issues.append("the image is almost blank")
    return issues


def perceptual_hash(image: Image.Image) -> str:
    return str(imagehash.phash(image.convert("RGB")))


def hamming(a: str, b: str) -> int:
    return imagehash.hex_to_hash(a) - imagehash.hex_to_hash(b)


def _exif_text(value: object) -> str:
    """EXIF strings are often NUL-padded or contain control bytes; keep printable text only."""
    text = value.decode(errors="ignore") if isinstance(value, bytes) else str(value or "")
    return "".join(ch for ch in text if ch.isprintable()).strip()[:80]


def _exif_check(exif: Image.Exif, report: ImageReport) -> None:
    tags = {ExifTags.TAGS.get(k, k): v for k, v in exif.items()} if exif else {}
    software = _exif_text(tags.get("Software"))
    make = _exif_text(tags.get("Make"))
    model = _exif_text(tags.get("Model"))
    if software and any(s in software.lower() for s in EDITING_SOFTWARE):
        report.add("metadata", "warn", f"Edited with {software}.")
    elif make or model:
        report.add("metadata", "pass", f"Taken with {' '.join(p for p in (make, model) if p)}.")
    else:
        report.add(
            "metadata",
            "info",
            "No camera metadata (normal for photos shared through messaging apps or screenshots).",
        )


def _ela_check(photo: Photo, report: ImageReport) -> None:
    if photo.format not in ("JPEG", "MPO"):
        report.add("edits", "skipped", "Edit analysis applies to JPEG photos only.")
        return
    rgb = photo.image.copy()  # already-decoded working copy: no second full-size decode
    rgb.thumbnail((1024, 1024))
    buf = io.BytesIO()
    rgb.save(buf, format="JPEG", quality=90)
    resaved = Image.open(io.BytesIO(buf.getvalue()))
    diff = np.asarray(ImageChops.difference(rgb, resaved), dtype=np.float32).mean(axis=2)
    # Compare error levels between 16x16 regions: a pasted region stands out from the rest.
    h, w = diff.shape
    bh, bw = max(1, h // 16), max(1, w // 16)
    blocks = diff[: bh * 16, : bw * 16].reshape(16, bh, 16, bw).mean(axis=(1, 3))
    median = float(np.median(blocks)) + 0.5
    outlier_ratio = float(blocks.max()) / median
    if outlier_ratio > 9.0 and float(blocks.max()) > 6.0:
        report.add("edits", "warn", "One region recompresses very differently from the rest - it may have been edited.")
    else:
        report.add("edits", "pass", "Compression is consistent across the photo.")


def _moire_check(image: Image.Image, report: ImageReport, *, expect_lit_screen: bool = False) -> None:
    gray = np.asarray(image.convert("L").resize((512, 512)), dtype=np.float32)
    gray -= gray.mean()
    window = np.outer(np.hanning(512), np.hanning(512))
    spectrum = np.log1p(np.abs(np.fft.fftshift(np.fft.fft2(gray * window))))
    yy, xx = np.ogrid[:512, :512]
    radius = np.sqrt((yy - 256) ** 2 + (xx - 256) ** 2)
    band = spectrum[(radius > 40) & (radius < 240)]
    # Screen photos produce isolated, very strong periodic peaks far above the noise floor.
    peak_z = (float(band.max()) - float(band.mean())) / (float(band.std()) + 1e-6)
    if peak_z <= 9.0:
        report.add("screen_photo", "pass", "No screen-capture pattern found.")
    elif expect_lit_screen:
        report.add(
            "screen_photo",
            "info",
            "Pixel-grid pattern found, which is expected when photographing a switched-on display.",
        )
    else:
        report.add("screen_photo", "warn", "Repeating pixel-grid pattern found - this may be a photo of a screen.")


# Devices that are normally photographed with a large display switched on.
LIT_SCREEN_CATEGORIES = {"tv", "laptop"}


def analyze_image(photo: Photo, index: int, category: str = "smartphone") -> ImageReport:
    """`photo` comes from imaging.decode: a working copy plus the stored file's format and EXIF."""
    image = photo.image
    report = ImageReport(index=index, phash=perceptual_hash(image), width=photo.size[0], height=photo.size[1])
    _exif_check(photo.exif, report)
    _ela_check(photo, report)
    _moire_check(image, report, expect_lit_screen=category in LIT_SCREEN_CATEGORIES)
    return report


def duplicate_checks(
    reports: list[ImageReport],
    existing: list[dict[str, Any]],
    *,
    owner_id: int,
    max_distance: int,
) -> None:
    """Flag photos that match photos already on the platform (or each other)."""
    for rep in reports:
        matches = [e for e in existing if e.get("phash") and hamming(rep.phash, e["phash"]) <= max_distance]
        foreign = [m for m in matches if m.get("user_id") != owner_id]
        own = [m for m in matches if m.get("user_id") == owner_id]
        if foreign:
            rep.add("reuse", "fail", "This photo already appears in another seller's listing.")
        elif own:
            ids = sorted({str(m["report_id"]) for m in own})
            rep.add("reuse", "warn", f"Same photo as your earlier inspection #{', #'.join(ids[:3])}.")
        else:
            rep.add("reuse", "pass", "Photo is not used in any other listing.")

    for i, a in enumerate(reports):
        for b in reports[i + 1 :]:
            if hamming(a.phash, b.phash) <= 2:
                b.add("reuse", "info", f"Photo {b.index + 1} is a near-identical copy of photo {a.index + 1}.")


def summarize(reports: list[ImageReport], extra_checks: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    """Combine per-image checks with listing-level ones (e.g. AI subject / model match)."""
    extra = extra_checks or []
    checks = [c for r in reports for c in r.checks] + extra
    if not any(c["check"] == "subject" for c in extra):
        checks.append(
            {
                "check": "subject",
                "status": "skipped",
                "detail": "Device-in-photo verification needs an AI vision provider.",
                "image_index": None,
            }
        )
    penalty = sum(STATUS_WEIGHT.get(c["status"], 0) for c in checks)
    score = max(0, 100 - penalty)
    if any(c["status"] == "fail" for c in checks) or score < 55:
        status = "suspicious"
    elif any(c["status"] == "warn" for c in checks):
        status = "needs_review"
    else:
        status = "verified"
    messages = {
        "verified": "No signs of reused, edited or screen-captured photos.",
        "needs_review": "Some photos have signals worth a closer look.",
        "suspicious": "Strong signs that these photos are reused or manipulated.",
    }
    return {
        "status": status,
        "score": score,
        "summary": messages[status],
        "checks": checks,
        "hashes": [r.phash for r in reports],
    }
