"""Image storage. Files are stored under a per-user prefix (``u<user_id>/<uuid>.<ext>``),
which is how the API enforces that users can only inspect photos they uploaded.

Two backends, chosen by settings.image_storage:
- database: photos live in the `image_blobs` table, so they survive restarts on hosts
  whose disk is temporary (e.g. Render's free plan). Default when DATABASE_URL is set.
- disk: photos live under settings.upload_dir (local development, tests, VMs with volumes).

Callers only use `save`, `read`, `load`, `url_for`, `owns`, `compact` and `delete`.
"""

from __future__ import annotations

import io
import logging
import re
import uuid
from pathlib import Path

from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.core.errors import NotFound, ValidationFailed
from app.db.repository import Repository
from app.services import imaging

logger = logging.getLogger(__name__)

ALLOWED_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp", "MPO": ".jpg"}
CONTENT_TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}
_KEY_RE = re.compile(r"^u(\d+)/[0-9a-f]{32}\.(jpg|png|webp)$")

# After an inspection, stored photos are only displayed, so they are shrunk to this size
# (with camera metadata kept) to make the most of a small free database.
DISPLAY_MAX_SIDE = 1600
DISPLAY_QUALITY = 85


def _root() -> Path:
    return get_settings().upload_dir


def validate_image_bytes(data: bytes, filename: str) -> str:
    """Return the file extension for a valid image or raise ValidationFailed."""
    settings = get_settings()
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise ValidationFailed(f"{filename}: file is larger than {settings.max_upload_mb} MB")
    try:
        with Image.open(io.BytesIO(data)) as img:
            fmt, (width, height) = img.format, img.size
            img.verify()  # detects truncated / corrupt files
    except Image.DecompressionBombError as exc:
        raise ValidationFailed(f"{filename}: image has too many pixels. Use a smaller photo.") from exc
    except (UnidentifiedImageError, OSError, SyntaxError) as exc:
        raise ValidationFailed(f"{filename}: not a valid image file") from exc
    if fmt not in ALLOWED_FORMATS:
        raise ValidationFailed(f"{filename}: unsupported format {fmt}. Use JPEG, PNG or WebP.")
    # JPEGs are decoded at reduced scale; other formats only at full size (see imaging.py).
    if fmt not in imaging.SCALABLE_FORMATS and width * height > imaging.MAX_FULL_DECODE_PIXELS:
        raise ValidationFailed(
            f"{filename}: {width}x{height} is too large for a {fmt} image. "
            f"Upload it as a JPEG, or under {imaging.MAX_FULL_DECODE_PIXELS // 1_000_000} megapixels."
        )
    return ALLOWED_FORMATS[fmt]


def save(user_id: int, data: bytes, filename: str, repo: Repository) -> str:
    ext = validate_image_bytes(data, filename)
    key = f"u{user_id}/{uuid.uuid4().hex}{ext}"
    if get_settings().images_in_database:
        repo.put_blob(key=key, user_id=user_id, content_type=CONTENT_TYPES[ext], data=data)
    else:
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


def _read_disk(key: str) -> bytes | None:
    path = (_root() / key).resolve()
    if _root().resolve() not in path.parents or not path.exists():
        return None
    return path.read_bytes()


def load(key: str, repo: Repository) -> tuple[bytes, str]:
    """Return (bytes, content type) for a stored photo."""
    if not _KEY_RE.match(key):
        raise ValidationFailed("Invalid image reference")
    if get_settings().images_in_database:
        blob = repo.get_blob(key)
        if blob:
            return blob["data"], blob["content_type"]
    # Disk backend, or a photo uploaded before database storage was switched on.
    data = _read_disk(key)
    if data is None:
        raise NotFound("Image not found. Upload it again.")
    return data, CONTENT_TYPES["." + key.rsplit(".", 1)[1]]


def read(key: str, repo: Repository) -> bytes:
    return load(key, repo)[0]


def delete(keys: list[str], repo: Repository) -> None:
    """Remove stored photos (e.g. when their report is deleted). Unknown keys are ignored."""
    keys = [k for k in keys if _KEY_RE.match(k)]
    if get_settings().images_in_database:
        repo.delete_blobs(keys)
    for key in keys:  # disk copies, if any (disk backend or photos from before the switch)
        path = (_root() / key).resolve()
        if _root().resolve() in path.parents and path.exists():
            path.unlink()


def compact(keys: list[str], repo: Repository) -> None:
    """Shrink stored originals once they have been analysed (database backend only).

    Inspections and authenticity checks always run on the full original; afterwards the
    photos are only displayed, so a 1600 px JPEG (camera metadata kept) is enough and
    typically ~10x smaller. Never fails the request: problems are only logged.
    """
    if not get_settings().images_in_database:
        return
    for key in keys:
        try:
            match = _KEY_RE.match(key)
            blob = repo.get_blob(key)
            if not match or not blob:
                continue
            photo = imaging.decode(blob["data"], DISPLAY_MAX_SIDE)
            if photo.format == "PNG" and photo.mode in ("RGBA", "LA", "P"):
                continue  # transparency: keep as is
            buf = io.BytesIO()
            options = {"format": "JPEG", "quality": DISPLAY_QUALITY, "optimize": True}
            if photo.exif:
                # Orientation is already applied, so reset it to "normal" in the copied metadata.
                photo.exif[0x0112] = 1
                options["exif"] = photo.exif.tobytes()
            photo.image.save(buf, **options)
            if buf.tell() < len(blob["data"]):
                repo.put_blob(key=key, user_id=int(match.group(1)), content_type="image/jpeg", data=buf.getvalue())
        except Exception:  # noqa: BLE001 - shrinking is an optimisation, never an error
            logger.warning("Could not shrink stored photo %s", key, exc_info=True)
