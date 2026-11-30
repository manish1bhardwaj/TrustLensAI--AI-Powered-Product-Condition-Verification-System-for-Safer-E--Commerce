# 🛡️ TrustLens AI

**Enterprise-Grade AI-Powered Product Condition Verification Platform**

TrustLens AI delivers computer vision defect detection, algorithmic severity scoring, dynamic financial valuation, and explainable AI reporting for consumer electronics condition inspection. Powered by a custom-trained **YOLOv8** deep learning architecture and **FastAPI** backend with a modern **React 18** client.

![Tech Stack](https://img.shields.io/badge/React-18-blue) ![FastAPI](https://img.shields.io/badge/FastAPI-0.104-green) ![Tailwind](https://img.shields.io/badge/TailwindCSS-3.4-cyan) ![YOLOv8](https://img.shields.io/badge/YOLOv8-Ultralytics-purple) ![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-emerald)

---

## ✨ System Capabilities

- 🔍 **YOLOv8 Deep Learning Detection** — Custom weights (`best_v2.pt`) trained to detect **cracks, scratches, stains, and intact/good zones** with per-image coordinate tracking.
- 📐 **Angle-Isolated Canvas Annotations** — Interactive bounding box canvas with dynamic color-coding and toggleable intact zones filter.
- 📊 **Area-Weighted Severity Scoring** — Algorithmic severity index (0–10) based on surface area coverage, damage multiplicity, and class weights.
- 💰 **Algorithmic Fair Market Valuation** — Dynamic price recommendation engine with confidence scores, market depreciation curves, and resale penalties.
- 📝 **Explainable AI Diagnostics** — Transparent LLM condition summary, technical repair recommendations, and diagnostic advisories.
- 📜 **Cryptographic Certificate Generation** — One-click PDF inspection certificate export.
- 🔐 **Stateless JWT Security & Token Refresh** — Dual-token (access + refresh) rotation architecture with automatic frontend Axios request interceptors.
- 📂 **Multi-Device History & Management** — Searchable inspection registry with category-based filtering and cascading deletion.

---

## 🛠️ Technology Stack

| Layer | Component | Description |
|---|---|---|
| **Frontend** | React 18, Vite, Tailwind CSS | High-performance SPA with client-side canvas rendering |
| **Backend** | FastAPI, Uvicorn, Pydantic v2 | High-throughput asynchronous REST microservice |
| **Deep Learning** | PyTorch, Ultralytics YOLOv8 | Custom 4-class computer vision object detector |
| **Database** | Supabase (PostgreSQL 15) | Relational database with row-level security and JSONB indexing |
| **Security** | Python-Jose, Bcrypt, PyJWT | Stateless HS256 JWT authentication with token rotation |
| **Storage** | Local Filesystem / S3-compatible | Static image hosting with Cross-Origin Resource Policy (CORP) |

---

## 📁 Repository Structure

```
TrustLensAI/
├── backend/                       # FastAPI REST API & YOLOv8 Inference Engine
│   ├── model/
│   │   └── best_v2.pt             # Trained YOLOv8 production model weights
│   ├── routes/
│   │   ├── auth.py                # Signup, login, token refresh, user profile
│   │   ├── upload.py              # Multi-file image upload validation
│   │   ├── analyze.py             # YOLOv8 inference & valuation orchestrator
│   │   └── reports.py             # Inspection retrieval and cascading deletion
│   ├── schemas/                   # Pydantic v2 request/response contracts
│   ├── services/                  # Core domain logic
│   │   ├── auth.py                # Password hashing and JWT issuance
│   │   ├── yolo.py                # Non-Maximum Suppression & bounding box tracking
│   │   ├── severity.py            # Geometric damage severity algorithm
│   │   ├── pricing.py             # Fair market depreciation engine
│   │   ├── llm.py                 # Condition summary generator
│   │   └── storage.py             # File streaming and hash-based storage
│   ├── uploads/                   # Uploaded inspection media
│   ├── config.py                  # Pydantic configuration loader
│   ├── database.py                # Supabase REST client singleton
│   ├── main.py                    # Application entrypoint & CORS middleware
│   ├── requirements.txt           # Python backend dependencies
│   └── test_api.py                # Automated end-to-end integration test suite
│
├── frontend/                      # React 18 Single Page Application
│   ├── src/
│   │   ├── api/axios.js           # Axios client with automated JWT refresh interceptor
│   │   ├── components/            # Reusable UI components (Navbar, Canvas, ProtectedRoute)
│   │   ├── context/AuthContext.jsx# Authentication session state provider
│   │   ├── pages/                 # Landing, Login, Signup, Dashboard, Upload, AnalysisResult
│   │   └── App.jsx                # Application routes and navigation guard
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── ml/                            # Machine Learning Training & Notebooks
│   ├── dataset/
│   │   └── data.yaml              # Dataset class mapping and directory config
│   ├── notebooks/
│   │   └── YOLOv8_Damage_Detection_Model.ipynb  # End-to-end model training notebook
│   ├── scripts/                   # Augmentation and dataset merge utilities
│   ├── requirements.txt           # Training dependencies
│   └── README.md                  # Model pipeline guide
│
├── docs/                          # Comprehensive Documentation & Assets
│   ├── screenshots/               # Verified application view screenshots
│   ├── generate_pdf.py            # Academic PDF generator script
│   ├── TrustLens_AI_Complete_Major_Project_Report.md
│   ├── TrustLens_AI_Complete_Major_Project_Report.pdf  # 88-page project report
│   └── TrustLens_AI_Synopsis_Major_Project.pdf
│
└── README.md                      # Project documentation
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Python 3.10+** (Recommended: 3.11)
- **Node.js 18+** & npm
- Active **Supabase** instance (PostgreSQL database)

---

### 2. Backend Setup & Startup

```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
.venv\Scripts\activate            # Windows
# source .venv/bin/activate       # Linux/macOS

# Install dependencies
pip install -r requirements.txt

# Start the API server
uvicorn main:app --host 0.0.0.0 --port 8000
```
- Interactive API documentation available at: **http://localhost:8000/docs**

---

### 3. Frontend Setup & Startup

```bash
cd frontend

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```
- Application user interface available at: **http://localhost:5173**

---

### 4. Running Automated Tests

Run the full end-to-end integration suite verifying authentication, token refresh, file upload, YOLOv8 inference, report retrieval, and cascading deletion:

```bash
cd backend
python test_api.py
```

---

## 📄 Documentation & Reports

The complete 88-page academic engineering report detailing the mathematical formulation, system architecture, database schema, and experimental results is available in the `docs/` folder:
- **Project Report (PDF)**: `docs/TrustLens_AI_Complete_Major_Project_Report.pdf`
- **Project Report (Markdown)**: `docs/TrustLens_AI_Complete_Major_Project_Report.md`
- **Initial Synopsis**: `docs/TrustLens_AI_Synopsis_Major_Project.pdf`
