from __future__ import annotations

import io
import os
import tempfile
from collections.abc import Iterator
from typing import Any

import numpy as np
import pytest

# Configure before the app (and its cached settings) are imported.
os.environ.update(
    {
        "ENVIRONMENT": "test",
        "SECRET_KEY": "test-secret-key-that-is-long-enough-for-hs256-0123456789",
        "DATABASE_URL": "",
        "LLM_PROVIDER": "none",
        "GEMINI_API_KEY": "",
        "OPENAI_API_KEY": "",
        "UPLOAD_DIR": tempfile.mkdtemp(prefix="trustlens-test-uploads-"),
        "BACKEND_URL": "http://testserver",
    }
)

from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from app.api.deps import get_detector_dep, get_llm  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.db import InMemoryRepository, PostgresRepository, Repository, get_repository  # noqa: E402
from app.db.migrate import run_migrations  # noqa: E402
from app.main import create_app  # noqa: E402
from app.services.llm import LLMClient  # noqa: E402


class FakeDetector:
    """Scripted inspector: the same detections on every photo, optional identification."""

    name = "fake"

    def __init__(self) -> None:
        self.per_image: list[dict[str, Any]] = []
        self.identification: dict[str, Any] | None = None
        self.calls = 0

    def inspect(self, images: list[Image.Image], *, hint: str = "") -> dict[str, Any]:
        self.calls += 1
        detections = [{**d, "image_index": i} for i in range(len(images)) for d in self.per_image]
        return {"identification": self.identification, "detections": detections}


def crack(x: float = 0.3, y: float = 0.3, w: float = 0.4, h: float = 0.4, conf: float = 0.9) -> dict[str, Any]:
    return {"label": "crack", "confidence": conf, "box": {"x": x, "y": y, "w": w, "h": h}, "area_pct": w * h * 100}


def scratch(x: float = 0.4, y: float = 0.4, w: float = 0.2, h: float = 0.03, conf: float = 0.8) -> dict[str, Any]:
    return {"label": "scratch", "confidence": conf, "box": {"x": x, "y": y, "w": w, "h": h}, "area_pct": w * h * 100}


def photo_bytes(seed: int = 0, size: tuple[int, int] = (800, 1200), fmt: str = "JPEG") -> bytes:
    """A noisy, textured photo-like image; different seeds give perceptually different images."""
    rng = np.random.default_rng(seed)
    h, w = size[1], size[0]
    yy, xx = np.mgrid[0:h, 0:w]
    base = (np.sin(xx / (20 + seed * 7)) + np.cos(yy / (15 + seed * 5))) * 60 + 128
    rgb = np.stack([base, np.roll(base, seed * 31, axis=1), np.roll(base, seed * 17, axis=0)], axis=2)
    rgb += rng.normal(0, 12, rgb.shape)
    buf = io.BytesIO()
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(buf, format=fmt, quality=92)
    return buf.getvalue()


TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "")


@pytest.fixture(scope="session")
def _pg_repo() -> Iterator[PostgresRepository]:
    """A real PostgreSQL database (only when TEST_DATABASE_URL is set). Its data is wiped."""
    run_migrations(TEST_DATABASE_URL)
    pg = PostgresRepository(TEST_DATABASE_URL, max_size=2)
    yield pg
    pg.close()


# API tests run against the in-memory fake, and also against PostgreSQL when
# TEST_DATABASE_URL points at a disposable database (CI does this).
@pytest.fixture(params=["memory", "postgres"] if TEST_DATABASE_URL else ["memory"])
def repo(request: pytest.FixtureRequest) -> Repository:
    if request.param == "memory":
        return InMemoryRepository()
    pg: PostgresRepository = request.getfixturevalue("_pg_repo")
    with pg.pool.connection() as conn:
        conn.execute("truncate users, reports, images, disputes restart identity cascade")
    return pg


@pytest.fixture
def detector() -> FakeDetector:
    return FakeDetector()


@pytest.fixture
def client(repo: Repository, detector: FakeDetector) -> Iterator[TestClient]:
    app = create_app(get_settings())
    app.dependency_overrides[get_repository] = lambda: repo
    app.dependency_overrides[get_detector_dep] = lambda: detector
    app.dependency_overrides[get_llm] = lambda: LLMClient(get_settings())
    with TestClient(app) as c:
        yield c


def signup(client: TestClient, email: str = "seller@example.com", name: str = "Seller One") -> dict[str, str]:
    res = client.post("/api/v1/auth/signup", json={"name": name, "email": email, "password": "Password123"})
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def upload(client: TestClient, headers: dict[str, str], seeds: tuple[int, ...] = (1,)) -> list[str]:
    files = [("files", (f"p{s}.jpg", photo_bytes(s), "image/jpeg")) for s in seeds]
    res = client.post("/api/v1/uploads", files=files, headers=headers)
    assert res.status_code == 201, res.text
    return [i["key"] for i in res.json()["images"]]
