from __future__ import annotations

from functools import lru_cache

from app.core.config import get_settings
from app.core.errors import ServiceUnavailable
from app.db.repository import InMemoryRepository, PostgresRepository, Repository

__all__ = ["InMemoryRepository", "PostgresRepository", "Repository", "close_repository", "get_repository"]


@lru_cache
def _postgres_repository() -> PostgresRepository:
    settings = get_settings()
    if not settings.database_url:
        raise ServiceUnavailable("Database is not configured (DATABASE_URL).")
    return PostgresRepository(settings.database_url, max_size=settings.db_pool_max_size)


def get_repository() -> Repository:
    """FastAPI dependency. Overridden with an in-memory repository in tests."""
    return _postgres_repository()


def close_repository() -> None:
    """Close the connection pool if one was opened (application shutdown)."""
    if _postgres_repository.cache_info().currsize:
        _postgres_repository().close()
        _postgres_repository.cache_clear()
