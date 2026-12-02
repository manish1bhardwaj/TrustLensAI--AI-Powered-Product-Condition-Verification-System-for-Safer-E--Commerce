"""Data access. Routes and services depend on the `Repository` protocol, never on the
database driver directly, so persistence can be swapped (and is swapped for an in-memory
fake in tests)."""

from __future__ import annotations

import itertools
import threading
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any, Protocol

# Columns returned for list views (the heavy `analysis` JSON is included because the
# dashboard needs device + grade; detections stay inside it).
REPORT_COLUMNS = "id,public_id,user_id,created_at,severity,recommended_price,base_price,declared_condition,image_urls,analysis,explanation,detections"


class Repository(Protocol):
    # users
    def get_user(self, user_id: int) -> dict[str, Any] | None: ...
    def get_user_by_email(self, email: str) -> dict[str, Any] | None: ...
    def create_user(self, *, name: str, email: str, password_hash: str) -> dict[str, Any]: ...

    # reports
    def create_report(self, data: dict[str, Any]) -> dict[str, Any]: ...
    def get_report(self, report_id: int) -> dict[str, Any] | None: ...
    def get_report_by_public_id(self, public_id: str) -> dict[str, Any] | None: ...
    def list_reports(self, user_id: int, *, limit: int, offset: int) -> tuple[list[dict[str, Any]], int]: ...
    def list_all_reports_for_user(self, user_id: int) -> list[dict[str, Any]]: ...
    def delete_report(self, report_id: int) -> None: ...

    # images / fraud
    def add_images(self, records: list[dict[str, Any]]) -> None: ...
    def list_image_hashes(self, *, limit: int = 20000) -> list[dict[str, Any]]: ...

    # disputes
    def create_dispute(self, data: dict[str, Any]) -> dict[str, Any]: ...
    def list_disputes_for_report(self, report_id: int) -> list[dict[str, Any]]: ...
    def list_disputes_for_seller(self, seller_id: int) -> list[dict[str, Any]]: ...

    # photo files (when stored in the database)
    def put_blob(self, *, key: str, user_id: int, content_type: str, data: bytes) -> None: ...
    def get_blob(self, key: str) -> dict[str, Any] | None: ...
    def delete_blobs(self, keys: list[str]) -> None: ...

    # health
    def ping(self) -> None: ...


class PostgresRepository:
    """PostgreSQL via psycopg 3 with a connection pool.

    Rows are returned as plain dicts shaped like JSON (UUIDs and timestamps as strings),
    so callers see the same data whatever the backend.
    """

    def __init__(self, database_url: str, *, min_size: int = 1, max_size: int = 10) -> None:
        from psycopg.rows import dict_row
        from psycopg_pool import ConnectionPool

        self.pool = ConnectionPool(
            database_url,
            min_size=min_size,
            max_size=max_size,
            # prepare_threshold=None: no server-side prepared statements, which transaction-mode
            # poolers (PgBouncer, Neon "-pooler" hosts) cannot always route correctly.
            kwargs={"row_factory": dict_row, "autocommit": True, "prepare_threshold": None},
            check=ConnectionPool.check_connection,  # drop connections the server closed while idle
            open=True,
        )

    def close(self) -> None:
        self.pool.close()

    # helpers -------------------------------------------------------------------------
    @staticmethod
    def _plain(row: dict[str, Any]) -> dict[str, Any]:
        out = {}
        for key, value in row.items():
            if isinstance(value, uuid.UUID):
                value = str(value)
            elif isinstance(value, datetime):
                value = value.isoformat()
            out[key] = value
        return out

    @staticmethod
    def _param(value: Any) -> Any:
        from psycopg.types.json import Jsonb

        return Jsonb(value) if isinstance(value, dict | list) else value

    def _all(self, sql: str, params: Sequence[Any] = ()) -> list[dict[str, Any]]:
        with self.pool.connection() as conn:
            return [self._plain(r) for r in conn.execute(sql, params).fetchall()]

    def _one(self, sql: str, params: Sequence[Any] = ()) -> dict[str, Any] | None:
        rows = self._all(sql, params)
        return rows[0] if rows else None

    def _insert(self, table: str, data: dict[str, Any]) -> dict[str, Any]:
        from psycopg import sql

        query = sql.SQL("insert into {} ({}) values ({}) returning *").format(
            sql.Identifier(table),
            sql.SQL(", ").join(map(sql.Identifier, data)),
            sql.SQL(", ").join(sql.Placeholder() * len(data)),
        )
        with self.pool.connection() as conn:
            row = conn.execute(query, [self._param(v) for v in data.values()]).fetchone()
        return self._plain(row)

    # users ---------------------------------------------------------------------------
    def get_user(self, user_id: int) -> dict[str, Any] | None:
        return self._one("select id, name, email, role, created_at from users where id = %s", (user_id,))

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        return self._one("select * from users where email = %s", (email,))

    def create_user(self, *, name: str, email: str, password_hash: str) -> dict[str, Any]:
        return self._insert("users", {"name": name, "email": email, "password_hash": password_hash, "role": "user"})

    # reports -------------------------------------------------------------------------
    def create_report(self, data: dict[str, Any]) -> dict[str, Any]:
        return self._insert("reports", data)

    def get_report(self, report_id: int) -> dict[str, Any] | None:
        return self._one("select * from reports where id = %s", (report_id,))

    def get_report_by_public_id(self, public_id: str) -> dict[str, Any] | None:
        try:
            uuid.UUID(public_id)
        except ValueError:
            return None  # not a share link we issued; avoid a database type error
        return self._one("select * from reports where public_id = %s", (public_id,))

    def list_reports(self, user_id: int, *, limit: int, offset: int) -> tuple[list[dict[str, Any]], int]:
        rows = self._all(
            f"select {REPORT_COLUMNS}, count(*) over () as _total from reports "
            "where user_id = %s order by created_at desc limit %s offset %s",
            (user_id, limit, offset),
        )
        if rows:
            total = rows[0]["_total"]
        else:  # page past the end: still report the real total
            total = self._one("select count(*) as n from reports where user_id = %s", (user_id,))["n"]
        for r in rows:
            r.pop("_total", None)
        return rows, total

    def list_all_reports_for_user(self, user_id: int) -> list[dict[str, Any]]:
        return self._all(
            "select id, severity, declared_condition, analysis from reports where user_id = %s", (user_id,)
        )

    def delete_report(self, report_id: int) -> None:
        # images and disputes are removed by ON DELETE CASCADE.
        with self.pool.connection() as conn:
            conn.execute("delete from reports where id = %s", (report_id,))

    # images --------------------------------------------------------------------------
    def add_images(self, records: list[dict[str, Any]]) -> None:
        if not records:
            return
        with self.pool.connection() as conn, conn.transaction(), conn.cursor() as cur:
            cur.executemany(
                "insert into images (report_id, user_id, url, phash) values (%s, %s, %s, %s)",
                [(r["report_id"], r.get("user_id"), r["url"], r.get("phash")) for r in records],
            )

    def list_image_hashes(self, *, limit: int = 20000) -> list[dict[str, Any]]:
        return self._all(
            "select report_id, user_id, phash from images where phash is not null order by id desc limit %s",
            (limit,),
        )

    # disputes ------------------------------------------------------------------------
    def create_dispute(self, data: dict[str, Any]) -> dict[str, Any]:
        return self._insert("disputes", data)

    def list_disputes_for_report(self, report_id: int) -> list[dict[str, Any]]:
        return self._all("select * from disputes where report_id = %s order by created_at desc", (report_id,))

    def list_disputes_for_seller(self, seller_id: int) -> list[dict[str, Any]]:
        return self._all("select id, report_id, verdict, created_at from disputes where seller_id = %s", (seller_id,))

    # photo files ---------------------------------------------------------------------
    def put_blob(self, *, key: str, user_id: int, content_type: str, data: bytes) -> None:
        with self.pool.connection() as conn:
            conn.execute(
                "insert into image_blobs (key, user_id, content_type, data) values (%s, %s, %s, %s) "
                "on conflict (key) do update set content_type = excluded.content_type, data = excluded.data",
                (key, user_id, content_type, data),
            )

    def get_blob(self, key: str) -> dict[str, Any] | None:
        row = self._one("select content_type, data from image_blobs where key = %s", (key,))
        if row:
            row["data"] = bytes(row["data"])
        return row

    def delete_blobs(self, keys: list[str]) -> None:
        if keys:
            with self.pool.connection() as conn:
                conn.execute("delete from image_blobs where key = any(%s)", (list(keys),))

    def ping(self) -> None:
        # Selecting the newest columns/tables also verifies that migrations have been applied.
        self._all("select id, public_id, analysis from reports limit 1")
        self._all("select id from disputes limit 1")
        self._all("select key from image_blobs limit 1")


class InMemoryRepository:
    """Thread-safe in-memory implementation for tests and local experiments."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._ids = {name: itertools.count(1) for name in ("users", "reports", "images", "disputes")}
        self.users: dict[int, dict[str, Any]] = {}
        self.reports: dict[int, dict[str, Any]] = {}
        self.images: list[dict[str, Any]] = []
        self.disputes: dict[int, dict[str, Any]] = {}
        self.blobs: dict[str, dict[str, Any]] = {}

    @staticmethod
    def _now() -> str:
        return datetime.now(UTC).isoformat()

    def get_user(self, user_id: int) -> dict[str, Any] | None:
        user = self.users.get(user_id)
        return {k: v for k, v in user.items() if k != "password_hash"} if user else None

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        return next((dict(u) for u in self.users.values() if u["email"] == email), None)

    def create_user(self, *, name: str, email: str, password_hash: str) -> dict[str, Any]:
        with self._lock:
            uid = next(self._ids["users"])
            self.users[uid] = {
                "id": uid,
                "name": name,
                "email": email,
                "password_hash": password_hash,
                "role": "user",
                "created_at": self._now(),
            }
            return dict(self.users[uid])

    def create_report(self, data: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            rid = next(self._ids["reports"])
            self.reports[rid] = {"id": rid, "public_id": str(uuid.uuid4()), "created_at": self._now(), **data}
            return dict(self.reports[rid])

    def get_report(self, report_id: int) -> dict[str, Any] | None:
        r = self.reports.get(report_id)
        return dict(r) if r else None

    def get_report_by_public_id(self, public_id: str) -> dict[str, Any] | None:
        return next((dict(r) for r in self.reports.values() if r["public_id"] == public_id), None)

    def list_reports(self, user_id: int, *, limit: int, offset: int) -> tuple[list[dict[str, Any]], int]:
        items = sorted(
            (r for r in self.reports.values() if r["user_id"] == user_id), key=lambda r: r["created_at"], reverse=True
        )
        return [dict(r) for r in items[offset : offset + limit]], len(items)

    def list_all_reports_for_user(self, user_id: int) -> list[dict[str, Any]]:
        return [dict(r) for r in self.reports.values() if r["user_id"] == user_id]

    def delete_report(self, report_id: int) -> None:
        with self._lock:
            self.reports.pop(report_id, None)
            self.images = [i for i in self.images if i["report_id"] != report_id]
            self.disputes = {k: d for k, d in self.disputes.items() if d["report_id"] != report_id}

    def add_images(self, records: list[dict[str, Any]]) -> None:
        with self._lock:
            for rec in records:
                self.images.append({"id": next(self._ids["images"]), **rec})

    def list_image_hashes(self, *, limit: int = 20000) -> list[dict[str, Any]]:
        return [
            {"report_id": i["report_id"], "user_id": i.get("user_id"), "phash": i["phash"]}
            for i in self.images
            if i.get("phash")
        ][-limit:]

    def create_dispute(self, data: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            did = next(self._ids["disputes"])
            self.disputes[did] = {"id": did, "created_at": self._now(), **data}
            return dict(self.disputes[did])

    def list_disputes_for_report(self, report_id: int) -> list[dict[str, Any]]:
        return [dict(d) for d in self.disputes.values() if d["report_id"] == report_id]

    def list_disputes_for_seller(self, seller_id: int) -> list[dict[str, Any]]:
        return [dict(d) for d in self.disputes.values() if d["seller_id"] == seller_id]

    def put_blob(self, *, key: str, user_id: int, content_type: str, data: bytes) -> None:
        with self._lock:
            self.blobs[key] = {"user_id": user_id, "content_type": content_type, "data": data}

    def get_blob(self, key: str) -> dict[str, Any] | None:
        blob = self.blobs.get(key)
        return {"content_type": blob["content_type"], "data": blob["data"]} if blob else None

    def delete_blobs(self, keys: list[str]) -> None:
        with self._lock:
            for key in keys:
                self.blobs.pop(key, None)

    def ping(self) -> None:
        return None
