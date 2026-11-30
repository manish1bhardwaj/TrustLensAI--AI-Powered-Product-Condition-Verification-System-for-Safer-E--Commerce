# TrustLens AI — Machine Learning Pipeline

This module encapsulates the dataset preprocessing, data augmentation, and YOLOv8 computer vision model training workflows.

---

## 1. Defect Classes
The model detects 4 discrete surface and structural conditions:
| Class ID | Label | Description | Impact on Valuation |
|---|---|---|---|
| `0` | `crack` | Screen, bezel, or rear glass fracture | Critical severity (-35% to -70%) |
| `1` | `good` | Pristine, defect-free surface zone | Positive baseline |
| `2` | `scratch` | Superficial hairline or deep scratch | Moderate severity (-5% to -20%) |
| `3` | `stain` | Discoloration, smudge, or residue | Cosmetic severity (-2% to -8%) |

---

## 2. Directory Structure
```
ml/
├── dataset/
│   └── data.yaml                  # YOLOv8 dataset configuration
├── notebooks/
│   └── YOLOv8_Damage_Detection_Model.ipynb  # End-to-end model training notebook
├── scripts/
│   ├── add_crack.py               # Dataset augmentation for crack annotations
│   └── merge.py                   # Multi-dataset fusion utility
├── requirements.txt               # ML training requirements
└── README.md                      # Pipeline documentation
```

---

## 3. Production Deployment
Trained weights (`best_v2.pt`) are deployed to the backend inference engine at:
```
backend/model/best_v2.pt
```
Loaded dynamically at backend startup via `ultralytics.YOLO`.
