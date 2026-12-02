# TrustLens AI

**AI product-condition verification for second-hand electronics.**

Sellers upload photos of a phone, tablet, laptop, smartwatch or TV. An AI inspection agent
identifies the device, finds and grades every visible defect, explains what the damage
means for daily use, recommends a fair price for a device of any age, checks that the
photos are genuine, and produces a shareable report that buyers can question. TrustLens
also scores sellers over time and helps resolve disputes with photo evidence.

**Live deployment**

| Part | URL | Host |
|---|---|---|
| Web app (frontend) | https://trustlensai-ai-powered-product-cond.vercel.app | Vercel |
| API (backend) | https://trustlensai-ai-powered-product-condition.onrender.com | Render (Docker) |
| Database | managed PostgreSQL | Neon |

---

## 1. Problem and solution

Buyers of used electronics cannot judge condition from photos, sellers over- or
under-describe damage, old devices are priced from their launch price, and fake or reused
photos are common. Disputes after delivery become one person's word against another's.

| Problem | What TrustLens does | Code |
|---|---|---|
| "Damaged" is too vague | Locates each defect with a bounding box, separates cosmetic wear from damage that affects use, grades A+ to D | `backend/app/services/severity.py`, `services/detection/` |
| Old devices are mispriced | Prices from launch price, age, end of software support and repair costs; shows every step | `backend/app/services/valuation.py`, `app/data/devices.json` |
| Fake, reused or edited photos | Perceptual-hash reuse detection, editing traces, photos of screens, camera metadata, "is this a real device", "matches the listed model" | `backend/app/services/authenticity.py` |
| Reports are hard to understand | Plain-language explanation plus a chat that answers questions from the report | `backend/app/services/explanation.py`, `chat.py` |
| Who can be trusted? | Seller trust score from disclosure accuracy, photo authenticity and dispute history | `backend/app/services/trust.py` |
| Disputes after delivery | Buyer uploads photos of what arrived; the AI compares them with the original inspection and suggests an outcome | `backend/app/services/disputes.py` |

## 2. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, lucide-react icons, react-hot-toast |
| Backend | Python 3.11, FastAPI, Pydantic v2 + pydantic-settings, Uvicorn / Gunicorn |
| AI (vision + language) | Google Gemini API (`gemini-flash-latest`, falls back to `gemini-flash-lite-latest`, `gemini-2.5-flash`) |
| Database | PostgreSQL 13+ via psycopg 3 with a connection pool (psycopg-pool) |
| Image processing | Pillow, NumPy, ImageHash (perceptual hashes) |
| Auth & security | JWT access + refresh tokens (PyJWT), bcrypt password hashing, SlowAPI rate limiting |
| Testing & quality | pytest (79 tests), Ruff lint + format, GitHub Actions CI with a PostgreSQL service |
| Deployment | Docker, Docker Compose, Render (backend), Vercel (frontend), Neon (PostgreSQL) |

### What changed from the first version

| Before | Now | Why |
|---|---|---|
| YOLOv8 object-detection model (PyTorch, local model file) | **Google Gemini vision API** | Works on every device type without training data; also identifies the device; on our labelled sample it was more accurate (15/15 vs 14/15); no GPU or 1 GB+ ML dependencies, so the backend image is ~250 MB |
| Supabase (hosted Postgres accessed through its REST API) | **Plain PostgreSQL** (psycopg 3, any provider: local, Neon, RDS, Docker) | No vendor lock-in, direct SQL, automatic migrations, real-database tests in CI |
| Light, form-style UI | **Dark, "agentic" UI** | The AI is presented as an agent that plans, runs visible steps and explains its verdict |
| Photos on local disk only | **Photos stored in PostgreSQL by default** | Free hosts (Render) wipe their disk on restart; storing photos in the database keeps them |

## 3. Architecture

```
 Browser (React SPA on Vercel)
        |  HTTPS, JSON, Bearer JWT          VITE_API_URL -> backend origin
        v
 FastAPI backend (Docker on Render) ------------------> Google Gemini API
   app/main.py          app factory; middleware: request id, security headers, CORS, gzip
   app/api/routes/      auth, uploads (+ /uploads/<key> photo files), catalog, reports
                        (inspections, public links, chat, disputes), health
   app/services/        domain logic as plain functions (unit tested)
   app/services/detection/  Detector interface + Gemini vision implementation
   app/db/repository.py Repository protocol: PostgreSQL implementation + in-memory fake
   app/db/migrate.py    applies migrations/*.sql once each, on startup
        |
        v
 PostgreSQL (Neon)  users, reports, images, disputes, image_blobs, schema_migrations
```

```
frontend/
  src/pages/        Landing, Login, Signup, Dashboard, NewInspection, Report, PublicReport, NotFound
  src/components/   Layout (sidebar app shell), AgentTimeline, ReportView, ChatPanel, DisputePanel,
                    DetectionViewer, PriceCard, TrustCard, AuthenticityPanel, PhotoPicker, DeviceSearch
  src/lib/api.js    fetch client: JSON + multipart, token refresh on 401, normalised errors
  vercel.json       SPA rewrites + cache and security headers
backend/
  app/ migrations/ tests/ scripts/evaluate_detector.py  Dockerfile  requirements.txt
docker-compose.yml  PostgreSQL + backend + frontend (nginx) for one-machine deployments
```

## 4. How an inspection works

1. **Upload**: the browser uploads 1 to 6 original photos (JPEG/PNG/WebP, ≤10 MB each). The
   server validates them and stores them under a per-user key `u<user_id>/<uuid>.<ext>`;
   users can only inspect their own photos.
2. **Device**: the seller either lets the agent **auto-identify** the device from the photos,
   picks it from the catalog (145 devices, 2013–2025, India launch prices), or types brand,
   model, launch year and launch price for any other device. If auto-identification fails,
   the API refuses (`device_unidentified`) instead of guessing, and the UI asks for the model.
3. **AI inspection (one Gemini request)** covering every photo returns the device identity,
   whether the photos show a real electronic device, and every defect with a bounding box,
   surface and note: `crack`, `scratch`, `dent`, `stain`, `screen_defect`, `broken_part`.
4. **Severity and grade**: defects are scored and split into cosmetic vs functional risk.

   | Grade | Label | Meaning |
   |---|---|---|
   | A+ | Like new | No visible defects |
   | A | Excellent | Minor cosmetic wear only |
   | B | Good | Visible wear, works normally |
   | C | Fair | Noticeable damage, parts may need repair |
   | D | Poor | Major damage, priced near parts value |

5. **Authenticity**: photo reuse across all listings (perceptual hash, Hamming distance ≤ 6),
   editing traces, photo-of-a-screen patterns, camera metadata, real-device and model-match
   checks. Result: `verified`, `needs_review` or `suspicious`.
6. **Valuation** (see below) and **disclosure check**: the seller's own description
   ("like new", "good", ...) is compared with what the photos show.
7. **Report**: the full analysis is stored as an immutable JSON snapshot with a public share
   link (`/r/<uuid>`). Stored photos are then shrunk to 1600 px for display (~10x smaller).

### How pricing works (and why a 2014 phone is not overpriced)

```
mint value today = launch price × first-year retention × annual retention^(age−1)
                   × 0.85 per year beyond the software-support window (max 5)
fair price       = max(salvage value, mint value − screen repair − cosmetic wear − risk)
```

Each device category (smartphone, tablet, laptop, smartwatch, TV) has its own depreciation
curve, repair costs and photo guidance; a cracked TV panel usually costs more than the TV is
worth, so it is priced at parts value. Example: iPhone 6 (2014, ₹53,500) is worth about
₹2,450 in mint condition in 2026 and ₹550 with a cracked screen. Every step is returned as a
breakdown and shown in the report.

### Seller trust score and disputes

- **Trust score (0–100)**: accuracy of condition descriptions, share of inspections with
  genuine photos, and disputes upheld against the seller. New sellers are marked provisional.
- **Disputes**: a logged-in buyer opens a dispute from the public report with photos of the
  device as received. The same AI inspects them with the original device as a hint and the
  result is compared with the original inspection: verdict `supported`,
  `partially_supported`, `consistent_with_listing` or `inconclusive`, with evidence, a
  recommendation and a suggested refund.

## 5. User interface (agentic design)

- **Landing**: hero with an animated example agent run (steps tick off, then grade, price and
  photo verdict appear), capabilities grid, "how a run works".
- **App shell**: sidebar with "New agent run", Dashboard, the agent's tools (vision damage
  scan, fair-price engine, photo forensics, report copilot) and the account; drawer on mobile.
- **Dashboard**: stat tiles (inspections, seller trust, photos verified, listed value),
  recent inspections, trust score card.
- **New inspection (agent workspace)**: photos, device (auto-identify / catalog / manual) and
  the seller's description on the left; on the right an **agent panel** shows the plan, then
  live progress (upload, identify, scan, verify, price, write report) with a timer and an
  agent log, and explains failures.
- **Report**: "Agent verdict" (grade ring, daily-use impact, fair price and range), photos
  with damage boxes, findings, photo forensics, an **agent trace** rebuilt from the stored
  report data, price breakdown, trust score, disputes, and **"Ask the agent"** chat.
- **Public report** (no login): the same report for buyers, with chat and disputes.

Dark theme with one teal accent, responsive down to 390 px, keyboard accessible, respects
`prefers-reduced-motion`. Code-split routes keep the first load small.

## 6. Data model (PostgreSQL)

| Table | Purpose | Key columns |
|---|---|---|
| `users` | Accounts | `id`, `name`, `email` (unique), `password_hash` (bcrypt), `role`, `created_at` |
| `reports` | Inspections | `id`, `public_id` (uuid share link), `user_id`, `severity`, `recommended_price`, `base_price`, `declared_condition`, `analysis` (jsonb snapshot), `explanation`, `image_urls`, `detections`, `created_at` |
| `images` | Photo fingerprints | `report_id`, `user_id`, `url`, `phash` (for reuse detection) |
| `disputes` | Buyer disputes | `report_id`, `seller_id`, `opened_by`, `reason`, `image_urls`, `verdict`, `analysis` (jsonb) |
| `image_blobs` | Photo files | `key`, `user_id`, `content_type`, `data` (bytea) |
| `schema_migrations` | Applied migrations | `version`, `applied_at` |

Migrations live in `backend/migrations/` (`001_baseline.sql`, `002_trust_layer.sql`,
`003_image_blobs.sql`) and are applied automatically on startup inside one transaction with
an advisory lock, so several workers or a connection pooler (e.g. Neon's) are safe. Deleting
a report cascades to its images and disputes and deletes their photo files.

## 7. AI details: Gemini vision (no local model)

There is no YOLO, PyTorch or model file in the project. The app tries `GEMINI_MODEL` first
and falls back to `GEMINI_FALLBACK_MODELS` when a quota runs out; if all are exhausted users
get a clear "quota used up" message. Without `GEMINI_API_KEY`, inspections are refused with
instructions; the app never reports "no damage" because detection did not run. Gemini also
powers buyer chat (rule-based answers are used if it is unavailable).

**Measured accuracy** (Dec 2026, Gemini Flash-Lite, free tier, 15 hand-labelled phone
photos: 10 cracked, 2 scratched, 3 undamaged): damage present/absent correct on 15/15, crack
precision and recall 100%, no false alarms on undamaged photos, 2–12 s per inspection. On the
same photos the previous YOLOv8 model scored 14/15 (it called a scratched phone cracked).
This is a small, single-device-type sample; `python scripts/evaluate_detector.py <folder>`
measures per-class precision/recall on any labelled set (YOLO txt format).

**Cost and privacy**: Google AI Studio's free tier has daily request limits per project.
On the free tier Google may use submitted content to improve its products; enable billing
for real customer data.

## 8. Security

- Passwords hashed with bcrypt; short-lived JWT access tokens plus refresh tokens.
- Rate limits on sign-up, login, uploads, inspections, chat and disputes.
- Users can only inspect their own uploads; other users' reports return 404 (no id probing).
- Upload validation: real image content, allowed formats, size and minimum resolution.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), strict
  CORS allow-list from `FRONTEND_URL` / `CORS_ORIGINS`, request ids in every log line.
- Production refuses to start without a strong `SECRET_KEY` and a `DATABASE_URL`, and hides
  the interactive API docs.

## 9. Testing

```bash
cd backend
pytest                                   # 79 tests, no network or database needed
TEST_DATABASE_URL=postgresql://postgres:<pw>@localhost:5432/trustlens_test pytest
```

Unit tests cover severity, valuation, authenticity, trust, categories, the Gemini adapter and
photo storage; API tests cover sign-up/login, uploads, inspections, public links, chat,
disputes, deletion and ownership rules using a scripted detector. With `TEST_DATABASE_URL`
(a disposable database; it is wiped) the API tests also run against real PostgreSQL. CI
(GitHub Actions) runs Ruff, the tests against a PostgreSQL service, and the frontend build.

## 10. Running locally

**Database**: install PostgreSQL 13+ and create an empty database; tables are created on
startup.

```bash
psql -U postgres -c "CREATE DATABASE trustlens"
```

**Backend**

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate      # Windows (source .venv/bin/activate elsewhere)
pip install -r requirements-dev.txt
copy .env.example .env                                # set DATABASE_URL, SECRET_KEY, GEMINI_API_KEY
uvicorn app.main:app --reload                         # http://localhost:8000/docs
```

**Frontend**

```bash
cd frontend
npm install
npm run dev                                           # http://localhost:5173 (proxies /api to :8000)
```

**Docker (everything on one machine)**: `docker compose up --build`, then open
http://localhost:8080. This starts PostgreSQL, the backend and the frontend; set
`POSTGRES_PASSWORD` first.

## 11. Deployment (current setup: free tiers)

| Service | Settings |
|---|---|
| **Neon** (PostgreSQL) | Create a project; copy the connection string (pooled `-pooler` host is fine, keep `sslmode=require`). |
| **Render** (backend) | Web service from the repo, root directory `backend`, runtime Docker, Free instance. Environment: `DATABASE_URL`, `SECRET_KEY`, `GEMINI_API_KEY`, `FRONTEND_URL` (Vercel URL, no trailing slash), `BACKEND_URL` (Render URL), `WEB_CONCURRENCY=1`. Health check path `/health`. |
| **Vercel** (frontend) | Root directory `frontend` (Vite, `vercel.json` included). Environment: `VITE_API_URL` = Render URL (set before building). |
| **cron-job.org** | Calls `https://<render-url>/health` every 10 minutes so the free Render service does not sleep. |

Notes:

- Tables are created automatically on the first start; `GET /health/ready` reports database,
  migrations and AI detector status.
- Photos are stored in the database (`IMAGE_STORAGE=auto`), because Render's free disk is wiped
  on every restart and redeploy.
- Free-tier limits: Neon 1 GB storage; Render free sleeps after 15 idle minutes (hence the
  cron job) and takes about a minute to start after a redeploy; Gemini free-tier daily quotas.
- Alternative: any Linux VM with Docker can run `docker compose up -d --build` behind a TLS
  proxy (Caddy/nginx); back up with `docker compose exec db pg_dump -U trustlens trustlens`.

### Configuration reference (`backend/.env.example`)

| Variable | Purpose |
|---|---|
| `ENVIRONMENT` | `development` / `test` / `production` |
| `DATABASE_URL` | PostgreSQL connection string |
| `DB_POOL_MAX_SIZE`, `AUTO_MIGRATE` | Connections per worker (default 5); apply migrations on startup (default true) |
| `IMAGE_STORAGE` | `auto` (database when `DATABASE_URL` is set), `database` or `disk` |
| `SECRET_KEY`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS` | JWT settings |
| `FRONTEND_URL`, `BACKEND_URL`, `CORS_ORIGINS` | Public URLs and extra allowed origins |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `GEMINI_MAX_IMAGE_SIDE` | AI inspection |
| `LLM_PROVIDER`, `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional OpenAI alternative for chat only |

## 12. API overview (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/signup`, `/auth/login`, `/auth/refresh` | JWT access + refresh tokens |
| GET | `/auth/me` | Current user |
| POST | `/uploads` | Upload 1–6 photos (validated, stored per user) |
| GET | `/uploads/<key>` (outside `/api/v1`) | Photo file |
| GET | `/catalog/devices?q=`, `/catalog/estimate` | Device search; mint value for any age |
| POST | `/inspections` | Run an inspection; returns the full report |
| GET/DELETE | `/reports`, `/reports/{id}` | Owner's reports (paginated); delete with photos |
| GET | `/public/reports/{public_id}` | Buyer view via share link |
| POST | `/reports/{id}/chat`, `/public/reports/{public_id}/chat` | Q&A grounded in the report |
| POST | `/public/reports/{public_id}/disputes` | Buyer dispute with new photos |
| GET | `/sellers/me/trust` | Seller trust score |
| GET | `/health`, `/health/ready` (outside `/api/v1`) | Liveness; readiness (database + AI) |

## 13. Known limitations and future work

- Photos cannot reveal battery health, internal faults, water damage or account locks;
  reports say so.
- Photo-forensics checks (editing traces, screen capture) are heuristics that raise warnings
  for review; reuse detection (perceptual hashes) is the strong signal.
- AI vision can miss very faint hairline scratches in blurry or low-resolution photos and can
  mistake strong reflections for damage; the app's photo guidance reduces this. Inspections
  need internet access to the Gemini API, and accuracy has only been measured on a small
  sample.
- In the agent panel, the server-side stages run in one request, so their progress is
  approximate; upload progress is real.
- Future work: larger labelled evaluation per device type, object storage (S3/R2) for photos
  at scale, marketplace integrations, battery/diagnostic data from the device itself,
  multilingual reports.
