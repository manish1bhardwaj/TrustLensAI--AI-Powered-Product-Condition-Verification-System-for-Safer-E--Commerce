import os
import logging
import tempfile
from pathlib import Path
from urllib.parse import urlparse
import requests as http_requests

# Set Ultralytics config dir to writable temp location before import to prevent permission warnings
os.environ.setdefault("YOLO_CONFIG_DIR", os.path.join(tempfile.gettempdir(), "ultralytics_cfg"))

from ultralytics import YOLO
from config import UPLOAD_DIR, BACKEND_URL

logger = logging.getLogger(__name__)

MODEL_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "model", "best_v2.pt")
_model = None

# Class-specific confidence thresholds to eliminate false glare/reflection cracks
CLASS_CONF_THRESHOLDS = {
    "crack": 0.52,    # High threshold to reject glossy light reflections and cable shadows
    "scratch": 0.35,  # Moderate threshold for hairline micro-scratches
    "stain": 0.35,    # Moderate threshold for smudge/discoloration
    "good": 0.40      # Confident verification of intact zones
}


def _get_model() -> YOLO:
    """Lazy-load the YOLO model once and cache it."""
    global _model
    if _model is None:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                f"YOLO model not found at {MODEL_PATH}. "
                "Please place best_v2.pt in the backend/model/ directory."
            )
        logger.info("Loading YOLO model from %s", MODEL_PATH)
        _model = YOLO(MODEL_PATH)
        logger.info("YOLO model loaded successfully. Classes: %s", _model.names)
    return _model


def _resolve_image_path(image_url: str) -> str:
    """Convert an image URL or local path to an accessible filesystem path for YOLO."""
    if os.path.isabs(image_url) and os.path.exists(image_url):
        return image_url

    parsed = urlparse(image_url)
    filename = os.path.basename(parsed.path or image_url)
    direct_local = os.path.join(UPLOAD_DIR, filename)
    if os.path.exists(direct_local):
        return direct_local

    backend_parsed = urlparse(BACKEND_URL)
    is_local = (
        parsed.hostname in ("localhost", "127.0.0.1", backend_parsed.hostname)
        or "/uploads/" in parsed.path
    )

    if is_local:
        rel_filename = parsed.path.split("/uploads/")[-1]
        local_path = os.path.join(UPLOAD_DIR, rel_filename)
        if os.path.exists(local_path):
            return local_path
        logger.warning("Local file not found at %s, attempting download fallback", local_path)

    logger.info("Downloading image from %s", image_url)
    response = http_requests.get(image_url, timeout=30)
    response.raise_for_status()

    suffix = Path(parsed.path).suffix or ".jpg"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    tmp.write(response.content)
    tmp.close()
    return tmp.name


def run_yolo(image_url: str, image_index: int = 0) -> list:
    """
    Run YOLOv8 inference with class-specific confidence filtering to eliminate false crack bias.
    """
    model = _get_model()
    image_path = _resolve_image_path(image_url)
    is_temp = not image_path.startswith(UPLOAD_DIR)

    try:
        # Run inference at baseline 0.30 confidence with Test-Time Augmentation (augment=True)
        results = model(image_path, conf=0.30, augment=True, verbose=False)
    except Exception as e:
        logger.warning("Augmented inference fallback to standard: %s", e)
        results = model(image_path, conf=0.30, verbose=False)
    finally:
        if is_temp and os.path.exists(image_path):
            try:
                os.unlink(image_path)
            except OSError:
                pass

    detections = []

    for result in results:
        if result.boxes is None or len(result.boxes) == 0:
            continue

        img_h, img_w = result.orig_shape
        img_area = img_h * img_w

        for box in result.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            w = max(0.0, x2 - x1)
            h = max(0.0, y2 - y1)
            area_pct = (w * h) / img_area * 100 if img_area > 0 else 0

            cls_id = int(box.cls[0].item())
            label = model.names.get(cls_id, f"class_{cls_id}").lower()
            confidence = round(float(box.conf[0].item()), 4)

            # Class-specific confidence gate: reject low-confidence glare cracks
            min_conf = CLASS_CONF_THRESHOLDS.get(label, 0.35)
            if confidence < min_conf:
                continue

            detections.append({
                "label": label,
                "confidence": confidence,
                "bbox": [round(x1, 1), round(y1, 1), round(w, 1), round(h, 1)],
                "area_pct": round(area_pct, 2),
                "image_index": image_index,
                "image_url": image_url,
                "is_damage": label != "good",
            })

    logger.info(
        "YOLO inference complete: %d verified detection(s) in image #%d (%s)",
        len(detections), image_index, image_url
    )
    return detections
