"""FastAPI application factory.

Run:  uvicorn app.main:app --reload            (development)
      gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w 1   (production, see Dockerfile)
"""

from __future__ import annotations

import logging
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app.api.deps import limiter
from app.api.routes import auth, catalog, health, reports, uploads
from app.core import memory
from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.logging import configure_logging, request_id_ctx
from app.db import close_repository
from app.db.migrate import run_migrations

logger = logging.getLogger("app")
VERSION = "2.0.0"


def _error(status: int, code: str, message: str, details: object = None) -> JSONResponse:
    body: dict = {"error": {"code": code, "message": message}}
    if details is not None:
        body["error"]["details"] = details
    return JSONResponse(status_code=status, content=body)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)
    memory.configure()

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting TrustLens AI %s (env=%s, detector=%s, llm=%s)",
            VERSION,
            settings.environment,
            settings.detector_backend,
            settings.llm_provider,
        )
        if settings.database_url and settings.auto_migrate and settings.environment != "test":
            try:
                run_migrations(settings.database_url)
            except Exception:  # noqa: BLE001 - keep serving; /health/ready reports the problem
                logger.exception("Database migrations failed")
        yield
        close_repository()

    app = FastAPI(
        title="TrustLens AI",
        version=VERSION,
        description="AI product-condition verification for second-hand electronics marketplaces.",
        lifespan=lifespan,
        docs_url="/docs" if settings.environment != "production" else None,
        redoc_url=None,
    )
    app.state.limiter = limiter
    limiter.enabled = settings.environment != "test"

    # --- Middleware (last added runs first) --------------------------------------------
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=False,  # bearer tokens, not cookies
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):  # noqa: ANN001, ANN202
        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]
        token = request_id_ctx.set(request_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            elapsed_ms = (time.perf_counter() - start) * 1000
            if not request.url.path.startswith(("/health", "/uploads/")):
                logger.info("%s %s -> %s (%.0f ms)", request.method, request.url.path, response.status_code, elapsed_ms)
        finally:
            request_id_ctx.reset(token)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.url.path.startswith("/uploads/"):
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
        return response

    # --- Errors ------------------------------------------------------------------------
    @app.exception_handler(AppError)
    async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
        return _error(exc.status_code, exc.code, exc.message, exc.details)

    @app.exception_handler(RequestValidationError)
    async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
        first = details[0] if details else {"field": "", "message": "Invalid request"}
        message = f"{first['field']}: {first['message']}" if first["field"] else first["message"]
        return _error(422, "validation_failed", message, details)

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(_: Request, exc: RateLimitExceeded) -> JSONResponse:
        return _error(429, "rate_limited", f"Too many requests ({exc.detail}). Please wait a moment.")

    @app.exception_handler(Exception)
    async def unhandled_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error: %s", exc)
        return _error(500, "internal_error", "Something went wrong on our side. Please try again.")

    # --- Routes ------------------------------------------------------------------------
    app.include_router(health.router)
    for module in (auth, uploads, catalog, reports):
        app.include_router(module.router, prefix=settings.api_prefix)
    app.include_router(uploads.files_router)

    @app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
    def root() -> dict:
        return {"name": "TrustLens AI", "version": VERSION, "docs": "/docs"}

    return app


app = create_app()
