"""End-to-end API flows against the in-memory repository and a scripted detector."""

from __future__ import annotations

from tests.conftest import crack, scratch, signup, upload


def test_health(client) -> None:
    assert client.get("/health").json() == {"status": "ok"}


def test_auth_flow_and_errors(client) -> None:
    headers = signup(client)
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200 and me.json()["email"] == "seller@example.com"

    dup = client.post(
        "/api/v1/auth/signup", json={"name": "X Y", "email": "SELLER@example.com", "password": "Password123"}
    )
    assert dup.status_code == 409 and dup.json()["error"]["code"] == "email_taken"

    bad = client.post("/api/v1/auth/login", json={"email": "seller@example.com", "password": "wrong-pass1"})
    assert bad.status_code == 401

    weak = client.post("/api/v1/auth/signup", json={"name": "X Y", "email": "a@b.com", "password": "short"})
    assert weak.status_code == 422 and weak.json()["error"]["code"] == "validation_failed"

    login = client.post("/api/v1/auth/login", json={"email": "seller@example.com", "password": "Password123"})
    refreshed = client.post("/api/v1/auth/refresh", json={"refresh_token": login.json()["refresh_token"]})
    assert refreshed.status_code == 200
    # An access token must not be accepted as a refresh token.
    wrong_type = client.post("/api/v1/auth/refresh", json={"refresh_token": login.json()["access_token"]})
    assert wrong_type.status_code == 401

    assert client.get("/api/v1/reports").status_code == 401


def test_upload_rejects_non_images(client) -> None:
    headers = signup(client)
    res = client.post("/api/v1/uploads", files=[("files", ("x.jpg", b"not an image", "image/jpeg"))], headers=headers)
    assert res.status_code == 422


def test_catalog_endpoints(client) -> None:
    found = client.get("/api/v1/catalog/devices", params={"q": "iphone 6"}).json()
    assert found[0]["id"] == "apple-iphone-6"
    est = client.get(
        "/api/v1/catalog/estimate", params={"launch_price": 53500, "release_year": 2014, "catalog_id": "apple-iphone-6"}
    ).json()
    assert est["mint_value"] < 5000 and est["years_unsupported"] > 0


def test_old_phone_inspection_end_to_end(client, detector) -> None:
    headers = signup(client)
    keys = upload(client, headers, seeds=(1, 2))
    detector.per_image = [crack()]

    res = client.post(
        "/api/v1/inspections",
        json={"image_keys": keys, "catalog_id": "apple-iphone-6", "declared_condition": "like_new"},
        headers=headers,
    )
    assert res.status_code == 201, res.text
    report = res.json()
    assert report["device"]["display_name"] == "Apple iPhone 6"
    assert report["device"]["release_year"] == 2014
    assert report["condition"]["has_functional_risk"]
    assert report["condition"]["grade"] in ("C", "D")
    val = report["valuation"]
    assert val["age_years"] >= 12
    assert val["recommended_price"] <= val["mint_value"] < 5000  # priced for its age, not its launch price
    assert report["disclosure"]["accurate"] is False  # declared like-new but cracked
    assert report["authenticity"]["status"] == "verified"
    assert "2014" in report["explanation"]["price"]
    assert report["seller"]["trust"]["level"] == "new"

    listing = client.get("/api/v1/reports", headers=headers).json()
    assert listing["total"] == 1 and listing["items"][0]["device_name"] == "Apple iPhone 6"


def test_unknown_device_is_rejected_instead_of_guessed(client) -> None:
    headers = signup(client)
    keys = upload(client, headers)
    res = client.post(
        "/api/v1/inspections", json={"image_keys": keys, "brand": "Nokia", "model": "3310"}, headers=headers
    )
    assert res.status_code == 422 and res.json()["error"]["code"] == "device_unidentified"

    # Providing launch year and price makes any device priceable.
    res = client.post(
        "/api/v1/inspections",
        json={"image_keys": keys, "brand": "Nokia", "model": "Lumia 920", "release_year": 2012, "launch_price": 38199},
        headers=headers,
    )
    assert res.status_code == 201, res.text
    assert res.json()["device"]["source"] == "seller_provided"


def test_cannot_inspect_another_users_photos(client) -> None:
    owner = signup(client, "a@example.com")
    keys = upload(client, owner)
    other = signup(client, "b@example.com")
    res = client.post("/api/v1/inspections", json={"image_keys": keys, "catalog_id": "apple-iphone-13"}, headers=other)
    assert res.status_code == 403


def test_reused_photos_across_sellers_are_flagged(client) -> None:
    first = signup(client, "a@example.com")
    client.post(
        "/api/v1/inspections",
        json={"image_keys": upload(client, first, (7,)), "catalog_id": "apple-iphone-13"},
        headers=first,
    )

    second = signup(client, "b@example.com")
    res = client.post(
        "/api/v1/inspections",
        json={"image_keys": upload(client, second, (7,)), "catalog_id": "apple-iphone-13"},
        headers=second,
    )
    assert res.json()["authenticity"]["status"] == "suspicious"


def test_report_ownership_public_link_chat_and_delete(client, detector) -> None:
    owner = signup(client, "a@example.com")
    detector.per_image = [scratch()]
    report = client.post(
        "/api/v1/inspections",
        json={"image_keys": upload(client, owner), "catalog_id": "apple-iphone-13", "notes": "private"},
        headers=owner,
    ).json()

    other = signup(client, "b@example.com")
    assert client.get(f"/api/v1/reports/{report['id']}", headers=other).status_code == 404

    public = client.get(f"/api/v1/public/reports/{report['public_id']}")
    assert public.status_code == 200 and public.json()["notes"] is None

    answer = client.post(
        f"/api/v1/public/reports/{report['public_id']}/chat", json={"question": "Is the price fair?"}
    ).json()
    assert answer["source"] == "rules" and "₹" in answer["answer"]
    battery = client.post(
        f"/api/v1/public/reports/{report['public_id']}/chat", json={"question": "How is the battery?"}
    ).json()
    assert "battery" in battery["answer"].lower()

    assert client.delete(f"/api/v1/reports/{report['id']}", headers=other).status_code == 404
    assert client.delete(f"/api/v1/reports/{report['id']}", headers=owner).status_code == 204
    assert client.get(f"/api/v1/reports/{report['id']}", headers=owner).status_code == 404


def test_dispute_flow_updates_seller_trust(client, detector) -> None:
    seller = signup(client, "seller@example.com")
    detector.per_image = [scratch()]
    report = client.post(
        "/api/v1/inspections",
        json={
            "image_keys": upload(client, seller, (1,)),
            "catalog_id": "apple-iphone-13",
            "declared_condition": "excellent",
        },
        headers=seller,
    ).json()
    assert report["disclosure"]["accurate"]

    buyer = signup(client, "buyer@example.com")
    detector.per_image = [scratch(), crack()]
    res = client.post(
        f"/api/v1/public/reports/{report['public_id']}/disputes",
        json={"reason": "Arrived with a cracked screen", "image_keys": upload(client, buyer, (9,))},
        headers=buyer,
    )
    assert res.status_code == 201, res.text
    dispute = res.json()
    assert dispute["verdict"] == "supported"
    assert "crack" in dispute["analysis"]["new_damage_types"]
    assert dispute["analysis"]["suggested_refund"] > 0

    # Sellers can't dispute their own listing; the dispute shows on the owner's report.
    own = client.post(
        f"/api/v1/public/reports/{report['public_id']}/disputes",
        json={"reason": "testing my own listing", "image_keys": upload(client, seller, (3,))},
        headers=seller,
    )
    assert own.status_code == 403
    assert len(client.get(f"/api/v1/reports/{report['id']}", headers=seller).json()["disputes"]) == 1

    trust = client.get("/api/v1/sellers/me/trust", headers=seller).json()
    assert trust["factors"][2]["value"].startswith("1 upheld")


def test_legacy_reports_still_render(client, repo) -> None:
    headers = signup(client)
    user_id = client.get("/api/v1/auth/me", headers=headers).json()["id"]
    repo.create_report(
        {
            "user_id": user_id,
            "base_price": 45000,
            "severity": 3,
            "recommended_price": 20000,
            "explanation": "old",
            "image_urls": ["http://x/uploads/a.jpg"],
            "detections": [{"label": "scratch", "confidence": 0.8}],
        }
    )
    listing = client.get("/api/v1/reports", headers=headers).json()
    assert listing["items"][0]["legacy"] is True
    detail = client.get(f"/api/v1/reports/{listing['items'][0]['id']}", headers=headers).json()
    assert detail["condition"]["grade"] == "B"
