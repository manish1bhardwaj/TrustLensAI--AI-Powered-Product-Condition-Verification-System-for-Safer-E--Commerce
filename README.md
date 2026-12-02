# TrustLens AI

AI product-condition verification for second-hand electronics. Sellers upload photos of a
phone, tablet, laptop or smartwatch; TrustLens grades the damage, explains what it means
for daily use, recommends a fair price for a device of any age, checks the photos are
genuine, and produces a shareable report for buyers. It also scores sellers over time and
assists with disputes.

| Problem-statement feature | Where |
|---|---|
| Damage severity (cosmetic vs functional risk) | `backend/app/services/severity.py`, `detection/` |
| Price recommendation, including old devices | `backend/app/services/valuation.py`, `data/devices.json` |
| Image authenticity & fraud (reused, edited, screen photos) | `backend/app/services/authenticity.py` |
| Human-readable explanation + buyer Q&A chat | `backend/app/services/explanation.py`, `chat.py` |
| Seller trust score | `backend/app/services/trust.py` |
| AI-assisted dispute resolution | `backend/app/services/disputes.py` |

## How pricing works (and why a 2014 phone is no longer overpriced)

```
mint value today = launch price × first-year retention × annual retention^(age−1)
                   × 0.85 per year beyond the software-support window (max 5)
fair price       = max(salvage value, mint value − screen repair − cosmetic wear − risk)
```

The launch year and price come from a reference catalog of ~150 devices (2013–2025,
India launch MSRP), from the seller (any device), or from AI identification of the photos
if an LLM key is configured. If none is available the API asks for them rather than
guessing. Example: iPhone 6 (2014, ₹53,500) is worth about ₹2,450 in mint condition in
2026, and ₹550 with a cracked screen. Every step is returned as a breakdown the UI shows.

## Architecture

```
frontend/  React 18 + Vite + Tailwind (code-split routes, ~72 KB gzipped first load)
backend/
  app/main.py            app factory, middleware (request id, security headers, CORS, gzip)
  app/api/routes/        auth, uploads, catalog, reports (inspections, public links, chat, disputes)
  app/services/          domain logic: pure functions, unit tested
  app/services/detection Gemini vision inspector (pluggable interface)
  app/db/repository.py   Repository protocol: Supabase implementation + in-memory fake for tests
  migrations/            SQL migrations for Supabase
  tests/                 pytest: unit + API flows (no network or database needed)
```

## Damage detection: Gemini vision (no local model)

Inspections use Google Gemini's vision model through its API. There is no YOLO, PyTorch
or model file in the project. One request per inspection covers every photo and returns:

- what the device is (category, brand, model, launch year and price), and whether the
  photos show a real electronic device at all
- every visible defect with a bounding box, the surface it is on and a short note:
  `crack`, `scratch`, `dent`, `stain`, `screen_defect` (dead pixels, lines, burn-in) and
  `broken_part` (hinge, keys, ports, TV stand)

This works on smartphones, tablets, laptops, smartwatches and TVs without any training data.

**Cost:** Google AI Studio has a free tier with daily limits per project, roughly tens of
requests a day for Flash and hundreds for Flash-Lite at the time of writing; check your
project's limits in AI Studio. The app tries `GEMINI_MODEL` first and falls back to
`GEMINI_FALLBACK_MODELS` when a quota runs out; if all are exhausted, users get a clear
"quota used up" message. Beyond the free tier the API is billed per request at low cost.

**Privacy:** on the free tier Google may use submitted content to improve its products. For
real customer data, enable billing (paid-tier data is not used for training).

**Measuring accuracy:** run `python scripts/evaluate_detector.py <labelled folder>` on a
labelled test set in the common YOLO txt format (e.g. a Roboflow Universe export) to get per-class precision/recall.
Accuracy is not claimed without such a measurement.

Measured so far (Dec 2026, Gemini Flash-Lite on the free tier, 15 sample phone photos labelled
by hand: 10 cracked, 2 scratched, 3 undamaged): damage present/absent correct on 15/15,
crack precision and recall 100%, no false alarms on undamaged photos, 2-10 s per inspection.
On the same photos the previous YOLOv8 model got 14/15 (it called a scratched phone cracked).
This is a small sample from one device type; run the script on a larger labelled set per
device type before relying on these numbers.

Without `GEMINI_API_KEY`, inspections are refused with instructions; the app never reports
"no damage" because detection did not run.

### Device types

Smartphones, tablets, laptops, smartwatches and TVs each have their own depreciation curve,
repair costs and photo guidance. For example, a cracked TV panel usually costs more to
replace than the TV is worth, so it is priced at parts value.

## Getting started

### 1. Database (Supabase)

Run in the Supabase SQL editor, in order:

1. `backend/migrations/001_baseline.sql` (no-op on the existing database)
2. `backend/migrations/002_trust_layer.sql` (**required**: new columns + disputes table)
3. `backend/migrations/003_enable_rls.sql` (recommended, **only after** switching `SUPABASE_KEY` to the service-role key)

`GET /health/ready` reports whether the schema is migrated.

### 2. Backend

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate      # Windows (source .venv/bin/activate elsewhere)
pip install -r requirements-dev.txt
copy .env.example .env                                # then fill in values
uvicorn app.main:app --reload                         # http://localhost:8000/docs
pytest                                                # 61 tests, no network needed
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                                           # http://localhost:5173 (proxies /api to :8000)
```

### Docker

```bash
docker compose up --build                             # http://localhost:8080
```

## Configuration

See `backend/.env.example`. Notable settings:

- `ENVIRONMENT=production` enforces a strong `SECRET_KEY` and hides `/docs`.
- `GEMINI_API_KEY` is required for inspections (free at https://aistudio.google.com/apikey).
  It also powers the "photo shows a real device" and "matches listed model" checks and
  free-form buyer chat. Chat falls back to rule-based answers if the AI is unavailable.

## API overview (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/signup`, `/auth/login`, `/auth/refresh` | JWT access + refresh tokens |
| POST | `/uploads` | Upload 1–6 photos (validated, stored per user) |
| GET | `/catalog/devices?q=`, `/catalog/estimate` | Device search; mint value for any age |
| POST | `/inspections` | Run an inspection; returns the full report |
| GET/DELETE | `/reports`, `/reports/{id}` | Owner's reports (paginated) |
| GET | `/public/reports/{public_id}` | Buyer view via share link |
| POST | `/reports/{id}/chat`, `/public/reports/{public_id}/chat` | Q&A grounded in the report |
| POST | `/public/reports/{public_id}/disputes` | Buyer dispute with new photos |
| GET | `/sellers/me/trust` | Seller trust score |

## Known limitations

- Photos cannot reveal battery health, internal faults or water damage; reports say so.
- Photo-forensics checks (editing traces, screen capture) are heuristics and only raise
  warnings for review. Reuse detection (perceptual hashes) is the strong signal.
- AI vision can miss very faint hairline scratches in low-resolution or blurry photos and
  can occasionally mistake strong reflections for damage; photo guidance in the app reduces
  this. Inspections need internet access to the Gemini API.
- Uploads are stored on local disk; use object storage (S3 / Supabase Storage) when running
  more than one backend instance.
