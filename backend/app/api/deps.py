"""Shared FastAPI dependencies. Tests override these via `app.dependency_overrides`."""

from __future__ import annotations

from functools import lru_cache
from typing import Annotated, Any

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import Settings, get_settings
from app.core.errors import Unauthorized
from app.core.security import decode_token
from app.db import Repository, get_repository
from app.services.detection import build_detector
from app.services.detection.base import Detector
from app.services.llm import LLMClient

limiter = Limiter(key_func=get_remote_address)
_bearer = HTTPBearer(auto_error=False)


@lru_cache
def _llm_singleton() -> LLMClient:
    return LLMClient(get_settings())


def get_llm() -> LLMClient:
    return _llm_singleton()


def get_detector_dep() -> Detector:
    # Cheap to build (no model to load); raises a clear 503 when no API key is configured.
    return build_detector(get_settings(), get_llm())


SettingsDep = Annotated[Settings, Depends(get_settings)]
RepoDep = Annotated[Repository, Depends(get_repository)]
LLMDep = Annotated[LLMClient, Depends(get_llm)]
DetectorDep = Annotated[Detector, Depends(get_detector_dep)]


def get_current_user(
    repo: RepoDep,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> dict[str, Any]:
    if credentials is None:
        raise Unauthorized("Authentication required")
    user_id = decode_token(credentials.credentials, "access")
    user = repo.get_user(user_id)
    if not user:
        raise Unauthorized("Account no longer exists")
    return user


CurrentUser = Annotated[dict[str, Any], Depends(get_current_user)]
