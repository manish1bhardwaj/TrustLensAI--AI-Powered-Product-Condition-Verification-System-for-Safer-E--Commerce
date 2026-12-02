"""Photo storage in the database (IMAGE_STORAGE=database), as used on hosts with temporary disks."""

from __future__ import annotations

import pytest

from app.core.config import get_settings
from tests.conftest import crack, signup, upload


@pytest.fixture
def db_images(monkeypatch, tmp_path):
    settings = get_settings()
    monkeypatch.setattr(settings, "image_storage", "database")
    # An empty upload folder: proves nothing is written to or read from disk.
    monkeypatch.setattr(settings, "upload_dir", tmp_path)
    return tmp_path


def test_photos_live_in_the_database_and_are_shrunk_after_inspection(client, detector, db_images) -> None:
    headers = signup(client)
    keys = upload(client, headers, seeds=(1, 2))
    assert list(db_images.iterdir()) == []

    served = client.get(f"/uploads/{keys[0]}")
    assert served.status_code == 200 and served.headers["content-type"] == "image/jpeg"
    original_size = len(served.content)

    detector.per_image = [crack()]
    res = client.post(
        "/api/v1/inspections", json={"image_keys": keys, "catalog_id": "apple-iphone-13"}, headers=headers
    )
    assert res.status_code == 201, res.text
    assert res.json()["condition"]["grade"] in ("C", "D")

    photo = client.get(res.json()["images"][0]["url"].removeprefix("http://testserver"))
    assert photo.status_code == 200
    assert 0 < len(photo.content) < original_size  # display copy replaces the analysed original
    assert list(db_images.iterdir()) == []


def test_missing_and_invalid_photo_keys(client, db_images) -> None:
    assert client.get("/uploads/u1/" + "0" * 32 + ".jpg").status_code == 404
    assert client.get("/uploads/../../etc/passwd").status_code in (404, 422)
    assert client.get("/uploads/not-a-key").status_code == 422


def test_head_requests_for_uptime_probes(client) -> None:
    assert client.head("/").status_code == 200
    assert client.head("/health").status_code == 200


def test_deleting_a_report_removes_its_photos(client, detector, db_images) -> None:
    headers = signup(client)
    keys = upload(client, headers, seeds=(3,))
    report = client.post(
        "/api/v1/inspections", json={"image_keys": keys, "catalog_id": "apple-iphone-13"}, headers=headers
    ).json()
    assert client.get(f"/uploads/{keys[0]}").status_code == 200
    assert client.delete(f"/api/v1/reports/{report['id']}", headers=headers).status_code == 204
    assert client.get(f"/uploads/{keys[0]}").status_code == 404
