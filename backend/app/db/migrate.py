"""Apply SQL migrations from backend/migrations in filename order.

Each file runs once, inside a transaction, and is recorded in `schema_migrations`.
A Postgres advisory lock makes concurrent runs safe (e.g. several gunicorn workers
starting at the same time), so this is called on application startup.

Manual run:  python -m app.db.migrate
"""

from __future__ import annotations

import logging
import sys

from app.core.config import BACKEND_DIR, get_settings

logger = logging.getLogger(__name__)

MIGRATIONS_DIR = BACKEND_DIR / "migrations"
_LOCK_ID = 727_001  # arbitrary constant shared by every instance of this app


def run_migrations(database_url: str) -> list[str]:
    """Apply pending migrations; returns the names of the files applied."""
    import psycopg

    applied: list[str] = []
    # One transaction with a transaction-scoped lock: released automatically on commit or
    # rollback, and safe behind connection poolers (PgBouncer / Neon "-pooler" hosts) where a
    # session lock could stay stuck on a shared server connection.
    with psycopg.connect(database_url, autocommit=True, prepare_threshold=None) as conn, conn.transaction():
        conn.execute("select pg_advisory_xact_lock(%s)", (_LOCK_ID,))
        conn.execute(
            "create table if not exists schema_migrations ("
            " version text primary key,"
            " applied_at timestamptz not null default now())"
        )
        done = {row[0] for row in conn.execute("select version from schema_migrations")}
        for path in sorted(MIGRATIONS_DIR.glob("*.sql")):
            if path.name in done:
                continue
            # No parameters: psycopg sends the file as one multi-statement query.
            conn.execute(path.read_text(encoding="utf-8"))
            conn.execute("insert into schema_migrations (version) values (%s)", (path.name,))
            logger.info("Applied migration %s", path.name)
            applied.append(path.name)
    return applied


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    settings = get_settings()
    if not settings.database_url:
        logger.error("DATABASE_URL is not set")
        return 1
    applied = run_migrations(settings.database_url)
    logger.info("Database is up to date (%d migration(s) applied now)", len(applied))
    return 0


if __name__ == "__main__":
    sys.exit(main())
