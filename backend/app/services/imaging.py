"""Memory-bounded photo decoding.

A 12 MP phone photo is ~36 MB once decoded and a 50 MP one ~150 MB, while the free
hosting plan has 512 MB in total. Nothing downstream needs full resolution (the AI gets
1024 px, the forensic checks 512-1024 px), so photos are decoded straight to a working
size and never held at full size:

* JPEG is decoded by libjpeg at 1/2, 1/4 or 1/8 scale (``Image.draft``), so even a 200 MP
  photo costs at most ~50 MB while it is being read.
* PNG / WebP can't be decoded at reduced scale, so uploads are capped at
  MAX_FULL_DECODE_PIXELS (see storage.validate_image_bytes).
* One decode at a time per process, so concurrent requests can't stack their peaks.
"""

from __future__ import annotations

import io
import math
import threading
from dataclasses import dataclass

from PIL import Image, ImageOps

# Formats libjpeg can decode at reduced scale.
SCALABLE_FORMATS = {"JPEG", "MPO"}
# Largest PNG / WebP accepted: decoded at full size, so ~96 MB as RGBA while it is read.
MAX_FULL_DECODE_PIXELS = 24_000_000

_ORIENTATION = 0x0112
_SWAPS_SIDES = {5, 6, 7, 8}  # EXIF orientations that rotate by 90 degrees
_decode_slot = threading.Lock()


@dataclass(frozen=True, slots=True)
class Photo:
    image: Image.Image  # RGB, EXIF-rotated, longest side <= the requested max_side
    format: str  # format of the stored file: JPEG, MPO, PNG or WEBP
    mode: str  # pixel mode of the stored file (e.g. RGBA for a transparent PNG)
    exif: Image.Exif  # camera metadata of the stored file
    size: tuple[int, int]  # full pixel size of the stored file, after rotation


def _draft_box(size: tuple[int, int], max_side: int) -> tuple[int, int]:
    """Smallest size whose long side still reaches max_side (libjpeg picks a scale >= it)."""
    w, h = size
    scale = max_side / max(w, h)
    return max(1, math.ceil(w * scale)), max(1, math.ceil(h * scale))


def decode(data: bytes, max_side: int) -> Photo:
    with _decode_slot, Image.open(io.BytesIO(data)) as img:
        fmt, mode, (w, h) = img.format or "", img.mode, img.size
        exif = img.getexif()
        if fmt in SCALABLE_FORMATS and max(w, h) > max_side:
            img.draft(None, _draft_box((w, h), max_side))
        img.thumbnail((max_side, max_side))  # decodes (at the draft scale) and shrinks in place
        image = ImageOps.exif_transpose(img)
    if image.mode != "RGB":
        image = image.convert("RGB")
    full = (h, w) if exif.get(_ORIENTATION) in _SWAPS_SIDES else (w, h)
    return Photo(image=image, format=fmt, mode=mode, exif=exif, size=full)
