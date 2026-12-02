import logging

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.api.deps import RepoDep, SettingsDep, get_llm
from app.services.detection import build_detector

router = APIRouter(tags=["health"])
logger = logging.getLogger(__name__)


@router.api_route("/health", methods=["GET", "HEAD"])
def liveness() -> dict:
    """Process is up (for container liveness probes)."""
    return {"status": "ok"}


@router.get("/health/ready")
def readiness(repo: RepoDep, settings: SettingsDep) -> JSONResponse:
    """Dependencies are usable: database reachable with migrated schema, detector loaded."""
    checks: dict[str, str] = {}
    try:
        repo.ping()
        checks["database"] = "ok"
    except Exception as exc:  # noqa: BLE001 - report any failure as not ready
        logger.warning("Readiness: database check failed: %s", exc)
        checks["database"] = "unavailable or not migrated (check DATABASE_URL; run python -m app.db.migrate)"
    try:
        checks["detector"] = f"ok ({build_detector(settings, get_llm()).name})"
    except Exception as exc:  # noqa: BLE001
        logger.warning("Readiness: detector failed to load: %s", exc)
        checks["detector"] = f"failed: {exc}"
    checks["llm"] = settings.llm_provider
    ready = all(v.startswith("ok") for k, v in checks.items() if k != "llm")
    return JSONResponse(
        status_code=200 if ready else 503, content={"status": "ready" if ready else "not_ready", "checks": checks}
    )
