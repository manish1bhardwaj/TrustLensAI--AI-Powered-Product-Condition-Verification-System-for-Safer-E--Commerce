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
  app/db/repository.py   Repository protocol: PostgreSQL implementation + in-memory fake for tests
  app/db/migrate.py      applies migrations/*.sql once each (runs on startup)
  migrations/            SQL migrations for PostgreSQL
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

### 1. Database (PostgreSQL 13+)

Create an empty database; the backend creates the tables itself.

```bash
# with PostgreSQL installed locally (Windows: psql is in C:\Program Files\PostgreSQL\<ver>\bin)
psql -U postgres -c "CREATE DATABASE trustlens"
```

Then set `DATABASE_URL` in `backend/.env`:

```
DATABASE_URL=postgresql://postgres:<your password>@localhost:5432/trustlens
```

On startup the backend applies every file in `backend/migrations/` that has not run yet
and records it in the `schema_migrations` table (safe with several workers or instances).
To run them by hand instead: `python -m app.db.migrate` (and set `AUTO_MIGRATE=false`).
`GET /health/ready` reports whether the database is reachable and migrated.

To add a schema change later, add a new file such as `003_something.sql`; never edit a
file that has already been applied.

### 2. Backend

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate      # Windows (source .venv/bin/activate elsewhere)
pip install -r requirements-dev.txt
copy .env.example .env                                # then fill in values
uvicorn app.main:app --reload                         # http://localhost:8000/docs
pytest                                                # no network or database needed
```

To also run the API tests against a real database, point `TEST_DATABASE_URL` at a
**disposable** database (its data is wiped): `TEST_DATABASE_URL=postgresql://postgres:<pw>@localhost:5432/trustlens_test pytest`.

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

This starts PostgreSQL, the backend and the frontend together. The database lives in the
`pgdata` volume; set `POSTGRES_PASSWORD` before the first start (it is fixed once the
volume is created).

## Deployment

The backend needs three things in production: a PostgreSQL database, `DATABASE_URL`
pointing at it, and a persistent disk for `uploads/`. Tables are created on first start.

Required environment variables for the backend:

| Variable | Value |
|---|---|
| `ENVIRONMENT` | `production` (the Docker image sets this) |
| `DATABASE_URL` | connection string from your database; add `?sslmode=require` if the provider needs SSL |
| `SECRET_KEY` | 32+ random characters: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `GEMINI_API_KEY` | required for inspections |
| `FRONTEND_URL`, `BACKEND_URL` | the public URLs, e.g. `https://trustlens.example.com` |

### Option A: one VM with Docker Compose (simplest)

On any Linux server with Docker:

```bash
git clone <repo> && cd TrustLensAI
cp backend/.env.example backend/.env        # set SECRET_KEY, GEMINI_API_KEY (DATABASE_URL is set by compose)
echo "POSTGRES_PASSWORD=$(openssl rand -hex 24)" > .env
echo "PUBLIC_URL=https://your-domain" >> .env
docker compose up -d --build
```

Put a TLS proxy (Caddy, nginx, or a Cloudflare tunnel) in front of port 8080. Back up the
database with `docker compose exec db pg_dump -U trustlens trustlens > backup.sql`.

### Option B: managed PostgreSQL + a container host

Create a database on a managed provider (Neon, Render, Railway, AWS RDS, Google Cloud SQL,
Azure, DigitalOcean...), copy its connection string into `DATABASE_URL`, and deploy
`backend/` (Dockerfile) and `frontend/` (Dockerfile) as two services. Notes:

- Managed providers generally require SSL: keep or add `sslmode=require` in the URL.
- If the provider gives a separate "pooled" connection string (e.g. PgBouncer), either
  works; the backend opens at most `DB_POOL_MAX_SIZE` (default 5) connections per worker,
  and runs `WEB_CONCURRENCY` (default 2) workers.
- Photos are stored in the database by default (`IMAGE_STORAGE=auto`), so free hosts that
  wipe their disk on restart (Render free) don't lose them. After an inspection the stored
  copy is shrunk to 1600 px (~10x smaller); deleting a report deletes its photos.
- Render's free plan sleeps after 15 idle minutes; an external cron job hitting `/health`
  every 10 minutes keeps it awake.
- The frontend's nginx proxies `/api` to a host named `backend`; if your platform names it
  differently, update `frontend/nginx.conf`.

### Moving existing data from Supabase

If the old Supabase project has data you want to keep, copy it with `pg_dump` using the
connection string from Supabase (Project Settings -> Database). Start the backend once
against the new empty database first, so the tables exist, then import:

```bash
pg_dump --data-only --no-owner -t users -t reports -t images -t disputes "<supabase url>" > data.sql
psql "$DATABASE_URL" -f data.sql
# make new ids continue after the imported ones
for t in users reports images disputes; do
  psql "$DATABASE_URL" -c "select setval(pg_get_serial_sequence('$t', 'id'), coalesce(max(id), 1)) from $t"
done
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
- Photos are stored in PostgreSQL by default. For heavy traffic, move them to object storage
  (S3, Cloudflare R2, GCS); callers only use `app/services/storage.py`.
