"""PostgreSQL-specific behaviour. Skipped unless TEST_DATABASE_URL is set."""

from __future__ import annotations

import pytest

from app.db.migrate import run_migrations
from tests.conftest import TEST_DATABASE_URL, signup

pytestmark = pytest.mark.skipif(not TEST_DATABASE_URL, reason="TEST_DATABASE_URL not set")


@pytest.fixture(params=["postgres"])
def repo(request: pytest.FixtureRequest):  # noqa: ANN201 - narrows conftest's repo to Postgres only
    pg = request.getfixturevalue("_pg_repo")
    with pg.pool.connection() as conn:
        conn.execute("truncate users, reports, images, disputes restart identity cascade")
    return pg


def test_migrations_are_recorded_and_not_reapplied(repo) -> None:
    assert run_migrations(TEST_DATABASE_URL) == []
    repo.ping()


def test_rows_are_json_shaped(repo) -> None:
    user = repo.create_user(name="A B", email="a@example.com", password_hash="x")
    report = repo.create_report({"user_id": user["id"], "severity": 1, "analysis": {"k": [1, 2]}, "image_urls": []})
    assert isinstance(report["public_id"], str) and isinstance(report["created_at"], str)
    assert repo.get_report_by_public_id(report["public_id"])["analysis"] == {"k": [1, 2]}
    assert "password_hash" not in repo.get_user(user["id"])


def test_malformed_public_link_is_not_found(client) -> None:
    assert client.get("/api/v1/public/reports/not-a-uuid").status_code == 404


def test_page_past_the_end_keeps_total(client, repo) -> None:
    headers = signup(client)
    user_id = client.get("/api/v1/auth/me", headers=headers).json()["id"]
    repo.create_report({"user_id": user_id, "severity": 0, "image_urls": [], "detections": []})
    rows, total = repo.list_reports(user_id, limit=10, offset=50)
    assert rows == [] and total == 1


def test_deleting_a_report_cascades(repo) -> None:
    user = repo.create_user(name="A B", email="a@example.com", password_hash="x")
    report = repo.create_report({"user_id": user["id"], "severity": 0, "image_urls": []})
    repo.add_images([{"report_id": report["id"], "user_id": user["id"], "url": "u", "phash": "ff"}])
    repo.create_dispute(
        {
            "report_id": report["id"],
            "seller_id": user["id"],
            "opened_by": user["id"],
            "reason": "r",
            "verdict": "supported",
            "analysis": {},
        }
    )
    repo.delete_report(report["id"])
    assert repo.list_image_hashes() == [] and repo.list_disputes_for_seller(user["id"]) == []
