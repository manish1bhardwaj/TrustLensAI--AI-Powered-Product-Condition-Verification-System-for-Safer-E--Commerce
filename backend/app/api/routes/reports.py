"""Inspections (create), the owner's reports, buyer-facing public reports, chat and disputes."""

from typing import Any

from fastapi import APIRouter, Query, Request, Response, status

from app.api.deps import CurrentUser, DetectorDep, LLMDep, RepoDep, SettingsDep, limiter
from app.core import memory
from app.core.errors import Forbidden, NotFound, ValidationFailed
from app.db import Repository
from app.schemas import (
    ChatRequest,
    ChatResponse,
    DisputeCreate,
    DisputeOut,
    InspectionCreate,
    ReportPage,
    ReportView,
    TrustOut,
)
from app.services import authenticity, chat, disputes, inspection, storage

router = APIRouter(tags=["reports"])


def _owned_report(repo: Repository, report_id: int, user_id: int) -> dict[str, Any]:
    row = repo.get_report(report_id)
    # 404 (not 403) for other users' reports so ids can't be probed.
    if not row or row["user_id"] != user_id:
        raise NotFound("Report not found")
    return row


def _public_report(repo: Repository, public_id: str) -> dict[str, Any]:
    row = repo.get_report_by_public_id(public_id)
    if not row:
        raise NotFound("Report not found")
    return row


def _with_seller(repo: Repository, row: dict[str, Any], view: dict[str, Any]) -> dict[str, Any]:
    seller = repo.get_user(row["user_id"]) or {}
    view["seller"] = {"name": seller.get("name", "Seller"), "trust": inspection.seller_trust(repo, row["user_id"])}
    return view


def _dispute_out(d: dict[str, Any]) -> dict[str, Any]:
    return {**d, "images": d.get("image_urls") or []}


# --- Seller: create and manage inspections ------------------------------------------------
@router.post("/inspections", response_model=ReportView, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def create_inspection(
    request: Request,
    body: InspectionCreate,
    user: CurrentUser,
    repo: RepoDep,
    detector: DetectorDep,
    settings: SettingsDep,
) -> dict[str, Any]:
    row = inspection.run(user=user, payload=body, repo=repo, detector=detector, settings=settings)
    return _with_seller(repo, row, inspection.to_view(row))


@router.get("/reports", response_model=ReportPage)
def list_reports(
    user: CurrentUser,
    repo: RepoDep,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
) -> dict[str, Any]:
    rows, total = repo.list_reports(user["id"], limit=limit, offset=offset)
    return {"items": [inspection.to_summary(r) for r in rows], "total": total, "limit": limit, "offset": offset}


@router.get("/reports/{report_id}", response_model=ReportView)
def get_report(report_id: int, user: CurrentUser, repo: RepoDep) -> dict[str, Any]:
    row = _owned_report(repo, report_id, user["id"])
    view = _with_seller(repo, row, inspection.to_view(row))
    view["disputes"] = [_dispute_out(d) for d in repo.list_disputes_for_report(report_id)]
    return view


@router.delete("/reports/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report(report_id: int, user: CurrentUser, repo: RepoDep) -> Response:
    row = _owned_report(repo, report_id, user["id"])
    # Photos of the listing and of any disputes on it go with the report.
    analysis = row.get("analysis") if isinstance(row.get("analysis"), dict) else {}
    refs = list(analysis.get("image_keys") or row.get("image_urls") or [])
    refs += [u for d in repo.list_disputes_for_report(report_id) for u in (d.get("image_urls") or [])]
    repo.delete_report(report_id)
    storage.delete([storage.key_from_reference(r) for r in refs], repo)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/reports/{report_id}/chat", response_model=ChatResponse)
@limiter.limit("20/minute")
def chat_owner(
    request: Request, report_id: int, body: ChatRequest, user: CurrentUser, repo: RepoDep, llm: LLMDep
) -> dict:
    row = _owned_report(repo, report_id, user["id"])
    return chat.answer(body.question, _with_seller(repo, row, inspection.to_view(row)), llm)


@router.get("/sellers/me/trust", response_model=TrustOut)
def my_trust(user: CurrentUser, repo: RepoDep) -> dict[str, Any]:
    return inspection.seller_trust(repo, user["id"])


# --- Buyer: shared report link ------------------------------------------------------------
@router.get("/public/reports/{public_id}", response_model=ReportView)
def get_public_report(public_id: str, repo: RepoDep) -> dict[str, Any]:
    row = _public_report(repo, public_id)
    view = _with_seller(repo, row, inspection.to_view(row))
    view["notes"] = None  # private seller notes stay private
    return view


@router.post("/public/reports/{public_id}/chat", response_model=ChatResponse)
@limiter.limit("20/minute")
def chat_public(request: Request, public_id: str, body: ChatRequest, repo: RepoDep, llm: LLMDep) -> dict:
    row = _public_report(repo, public_id)
    return chat.answer(body.question, _with_seller(repo, row, inspection.to_view(row)), llm)


@router.post("/public/reports/{public_id}/disputes", response_model=DisputeOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
def open_dispute(
    request: Request,
    public_id: str,
    body: DisputeCreate,
    user: CurrentUser,
    repo: RepoDep,
    detector: DetectorDep,
    settings: SettingsDep,
) -> dict[str, Any]:
    row = _public_report(repo, public_id)
    if row["user_id"] == user["id"]:
        raise Forbidden("You can't open a dispute on your own listing.")
    original = row.get("analysis")
    if not isinstance(original, dict) or original.get("version") != inspection.ANALYSIS_VERSION:
        raise ValidationFailed("This report was created with an older version and can't be disputed automatically.")
    try:
        return _evaluate_dispute(row, original, body, user, repo, detector, settings)
    finally:
        memory.release()


def _evaluate_dispute(
    row: dict[str, Any],
    original: dict[str, Any],
    body: DisputeCreate,
    user: dict[str, Any],
    repo: Repository,
    detector: Any,
    settings: Any,
) -> dict[str, Any]:
    images = inspection.load_images(user["id"], body.image_keys, settings, repo)
    # Same inspector and the same device hint as the original inspection, so before/after
    # are comparable.
    inspected = detector.inspect([i.oriented for i in images], hint=original["device"]["display_name"])
    listing_hashes = [h["phash"] for h in repo.list_image_hashes() if h["report_id"] == row["id"]]
    result = disputes.evaluate(
        original=original,
        new_detections=inspected["detections"],
        new_identification=inspected["identification"],
        new_hashes=[authenticity.perceptual_hash(i.oriented) for i in images],
        listing_hashes=listing_hashes,
        max_hash_distance=settings.duplicate_hash_max_distance,
    )
    created = repo.create_dispute(
        {
            "report_id": row["id"],
            "seller_id": row["user_id"],
            "opened_by": user["id"],
            "reason": body.reason,
            "image_urls": [storage.url_for(i.key) for i in images],
            "verdict": result["verdict"],
            "analysis": result,
        }
    )
    storage.compact([i.key for i in images], repo)
    return _dispute_out(created)
