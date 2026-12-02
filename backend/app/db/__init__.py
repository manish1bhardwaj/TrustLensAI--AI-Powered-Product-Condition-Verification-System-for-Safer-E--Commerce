from __future__ import annotations

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import ServiceUnavailable
from app.db.repository import InMemoryRepository, Repository, SupabaseRepository

__all__ = ["InMemoryRepository", "Repository", "SupabaseRepository", "get_repository"]


@lru_cache
def _supabase_repository() -> SupabaseRepository:
    settings = get_settings()
    if not (settings.supabase_url and settings.supabase_key):
        raise ServiceUnavailable("Database is not configured (SUPABASE_URL / SUPABASE_KEY).")
    return SupabaseRepository(settings.supabase_url, settings.supabase_key)


def get_repository() -> Repository:
    """FastAPI dependency. Overridden with an in-memory repository in tests."""
    return _supabase_repository()
