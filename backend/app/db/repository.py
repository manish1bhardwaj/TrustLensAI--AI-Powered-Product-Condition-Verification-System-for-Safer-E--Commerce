"""Data access. Routes and services depend on the `Repository` protocol, never on Supabase
directly, so persistence can be swapped (and is swapped for an in-memory fake in tests)."""

from __future__ import annotations

import itertools
import threading
import uuid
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

    # health
    def ping(self) -> None: ...


class SupabaseRepository:
    def __init__(self, url: str, key: str) -> None:
        from supabase import create_client

        self.client = create_client(url, key)

    def _t(self, name: str):  # noqa: ANN202 - supabase query builder
        return self.client.table(name)

    @staticmethod
    def _first(result: Any) -> dict[str, Any] | None:
        return result.data[0] if result.data else None

    # users ---------------------------------------------------------------------------
    def get_user(self, user_id: int) -> dict[str, Any] | None:
        return self._first(
            self._t("users").select("id,name,email,role,created_at").eq("id", user_id).limit(1).execute()
        )

    def get_user_by_email(self, email: str) -> dict[str, Any] | None:
        return self._first(self._t("users").select("*").eq("email", email).limit(1).execute())

    def create_user(self, *, name: str, email: str, password_hash: str) -> dict[str, Any]:
        result = (
            self._t("users")
            .insert({"name": name, "email": email, "password_hash": password_hash, "role": "user"})
            .execute()
        )
        return result.data[0]

    # reports -------------------------------------------------------------------------
    def create_report(self, data: dict[str, Any]) -> dict[str, Any]:
        return self._t("reports").insert(data).execute().data[0]

    def get_report(self, report_id: int) -> dict[str, Any] | None:
        return self._first(self._t("reports").select("*").eq("id", report_id).limit(1).execute())

    def get_report_by_public_id(self, public_id: str) -> dict[str, Any] | None:
        return self._first(self._t("reports").select("*").eq("public_id", public_id).limit(1).execute())

    def list_reports(self, user_id: int, *, limit: int, offset: int) -> tuple[list[dict[str, Any]], int]:
        result = (
            self._t("reports")
            .select(REPORT_COLUMNS, count="exact")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        return result.data or [], result.count or 0

    def list_all_reports_for_user(self, user_id: int) -> list[dict[str, Any]]:
        result = self._t("reports").select("id,severity,declared_condition,analysis").eq("user_id", user_id).execute()
        return result.data or []

    def delete_report(self, report_id: int) -> None:
        # Child rows cascade with the migrated schema; delete explicitly for older schemas.
        self._t("images").delete().eq("report_id", report_id).execute()
        self._t("reports").delete().eq("id", report_id).execute()

    # images --------------------------------------------------------------------------
    def add_images(self, records: list[dict[str, Any]]) -> None:
        if records:
            self._t("images").insert(records).execute()

    def list_image_hashes(self, *, limit: int = 20000) -> list[dict[str, Any]]:
        result = (
            self._t("images")
            .select("report_id,user_id,phash")
            .not_.is_("phash", "null")
            .order("id", desc=True)
            .limit(limit)
            .execute()
        )
        return result.data or []

    # disputes ------------------------------------------------------------------------
    def create_dispute(self, data: dict[str, Any]) -> dict[str, Any]:
        return self._t("disputes").insert(data).execute().data[0]

    def list_disputes_for_report(self, report_id: int) -> list[dict[str, Any]]:
        result = self._t("disputes").select("*").eq("report_id", report_id).order("created_at", desc=True).execute()
        return result.data or []

    def list_disputes_for_seller(self, seller_id: int) -> list[dict[str, Any]]:
        result = self._t("disputes").select("id,report_id,verdict,created_at").eq("seller_id", seller_id).execute()
        return result.data or []

    def ping(self) -> None:
        # Selecting the new columns also verifies that migrations have been applied.
        self._t("reports").select("id,public_id,analysis").limit(1).execute()
        self._t("disputes").select("id").limit(1).execute()


class InMemoryRepository:
    """Thread-safe in-memory implementation for tests and local experiments."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._ids = {name: itertools.count(1) for name in ("users", "reports", "images", "disputes")}
        self.users: dict[int, dict[str, Any]] = {}
        self.reports: dict[int, dict[str, Any]] = {}
        self.images: list[dict[str, Any]] = []
        self.disputes: dict[int, dict[str, Any]] = {}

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

    def ping(self) -> None:
        return None
