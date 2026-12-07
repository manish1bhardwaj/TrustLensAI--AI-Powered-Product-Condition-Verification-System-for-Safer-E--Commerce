# Production image (~250 MB): no ML libraries; damage detection runs on the Gemini API.
FROM python:3.11-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

# curl is used by the container HEALTHCHECK.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app
COPY migrations ./migrations

RUN useradd --create-home --uid 10001 appuser \
    && mkdir -p /app/uploads && chown -R appuser /app/uploads
USER appuser

ENV ENVIRONMENT=production PORT=8000
# numpy/scipy only run small FFTs here; one math thread avoids per-thread buffers.
ENV OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD curl -fsS http://localhost:${PORT}/health || exit 1

# One worker by default: each worker is a full copy of the app, and the free plan has 512 MB.
# Workers are recycled every few hundred requests as a backstop against slow memory growth.
CMD ["sh", "-c", "gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w ${WEB_CONCURRENCY:-1} -b 0.0.0.0:${PORT} --timeout 120 --max-requests 300 --max-requests-jitter 50 --access-logfile -"]
