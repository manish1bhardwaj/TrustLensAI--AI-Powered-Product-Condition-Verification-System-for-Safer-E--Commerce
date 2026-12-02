"""Measure damage-detection accuracy on a labelled dataset (YOLO format).

    python scripts/evaluate_detector.py path/to/dataset/test --limit 40

The folder needs `images/` and `labels/` (one .txt per image: `class cx cy w h`, normalized)
and a data.yaml next to it or one level up listing the class `names`. Each image costs one
Gemini request, so keep --limit within your daily quota.

A prediction counts as correct when its label matches a ground-truth box with IoU >= 0.3
(cracks and scratches are thin, so a strict IoU would punish correct but looser boxes).
"""

from __future__ import annotations

import argparse
import re
import sys
from collections import Counter
from pathlib import Path

from PIL import Image, ImageOps

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings  # noqa: E402
from app.services.detection import build_detector  # noqa: E402

IOU_THRESHOLD = 0.3


def class_names(folder: Path) -> list[str]:
    for candidate in (folder / "data.yaml", folder.parent / "data.yaml"):
        if candidate.exists():
            match = re.search(r"names:\s*\[(.*?)\]", candidate.read_text(), re.S)
            if match:
                return [n.strip().strip("'\"") for n in match.group(1).split(",")]
    raise SystemExit("data.yaml with `names: [...]` not found next to the dataset folder")


def iou(a: dict, b: dict) -> float:
    ix = max(0.0, min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"]))
    iy = max(0.0, min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"]))
    inter = ix * iy
    union = a["w"] * a["h"] + b["w"] * b["h"] - inter
    return inter / union if union else 0.0


def load_truth(label_file: Path, names: list[str]) -> list[dict]:
    truth = []
    if label_file.exists():
        for line in label_file.read_text().splitlines():
            parts = line.split()
            if len(parts) < 5:
                continue
            label = names[int(parts[0])]
            if label == "good":
                continue
            cx, cy, w, h = map(float, parts[1:5])
            truth.append({"label": label, "box": {"x": cx - w / 2, "y": cy - h / 2, "w": w, "h": h}})
    return truth


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("--limit", type=int, default=40)
    args = parser.parse_args()

    names = class_names(args.folder)
    detector = build_detector(get_settings())
    tp, fp, fn = Counter(), Counter(), Counter()
    images = sorted(
        p for p in (args.folder / "images").iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    )

    for i, path in enumerate(images[: args.limit], start=1):
        truth = load_truth(args.folder / "labels" / f"{path.stem}.txt", names)
        preds = detector.inspect([ImageOps.exif_transpose(Image.open(path)).convert("RGB")])["detections"]
        unmatched = list(truth)
        for p in preds:
            match = next(
                (t for t in unmatched if t["label"] == p["label"] and iou(t["box"], p["box"]) >= IOU_THRESHOLD), None
            )
            if match:
                tp[p["label"]] += 1
                unmatched.remove(match)
            else:
                fp[p["label"]] += 1
        for t in unmatched:
            fn[t["label"]] += 1
        print(f"[{i}/{min(args.limit, len(images))}] {path.name}: {len(truth)} labelled, {len(preds)} predicted")

    print(f"\n{'class':<14}{'precision':>10}{'recall':>8}{'TP':>5}{'FP':>5}{'FN':>5}")
    for label in sorted(set(tp) | set(fp) | set(fn)):
        p = tp[label] / (tp[label] + fp[label]) if tp[label] + fp[label] else 0.0
        r = tp[label] / (tp[label] + fn[label]) if tp[label] + fn[label] else 0.0
        print(f"{label:<14}{p:>10.2f}{r:>8.2f}{tp[label]:>5}{fp[label]:>5}{fn[label]:>5}")


if __name__ == "__main__":
    main()
