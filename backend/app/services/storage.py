"""Image storage. Files are stored under a per-user prefix (``u<user_id>/<uuid>.<ext>``),
which is how the API enforces that users can only inspect photos they uploaded.

Local disk is used here; for multi-instance deployments swap this module for object
storage (Supabase Storage / S3) - callers only use `save`, `read`, `url_for`, `owns`.
"""

from __future__ import annotations

import io
import re
import uuid
from pathlib import Path

from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.errors import NotFound, ValidationFailed

ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp", "MPO": ".jpg"}
_KEY_RE = re.compile(r"^u\d+/[0-9a-f]{32}\.(jpg|png|webp)$")


def _root() -> Path:
    return get_settings().upload_dir


def validate_image_bytes(data: bytes, filename: str) -> str:
    """Return the file extension for a valid image or raise ValidationFailed."""
    settings = get_settings()
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise ValidationFailed(f"{filename}: file is larger than {settings.max_upload_mb} MB")
    try:
        with Image.open(io.BytesIO(data)) as img:
            fmt = img.format
            img.verify()  # detects truncated / corrupt files
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValidationFailed(f"{filename}: not a valid image file") from exc
    if fmt not in ALLOWED_FORMATS:
        raise ValidationFailed(f"{filename}: unsupported format {fmt}. Use JPEG, PNG or WebP.")
    return ALLOWED_FORMATS[fmt]


def save(user_id: int, data: bytes, filename: str) -> str:
    ext = validate_image_bytes(data, filename)
    key = f"u{user_id}/{uuid.uuid4().hex}{ext}"
    path = _root() / key
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return key


def url_for(key: str) -> str:
    return f"{get_settings().backend_url.rstrip('/')}/uploads/{key}"


def key_from_reference(ref: str) -> str:
    """Accept either a storage key or a URL produced by `url_for`."""
    return ref.split("/uploads/", 1)[1] if "/uploads/" in ref else ref


def owns(user_id: int, key: str) -> bool:
    return bool(_KEY_RE.match(key)) and key.startswith(f"u{user_id}/")


def read(key: str) -> bytes:
    if not _KEY_RE.match(key):
        raise ValidationFailed("Invalid image reference")
    path = (_root() / key).resolve()
    if _root().resolve() not in path.parents or not path.exists():
        raise NotFound("Image not found. Upload it again.")
    return path.read_bytes()
