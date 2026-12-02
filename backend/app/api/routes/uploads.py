from fastapi import APIRouter, File, Request, Response, UploadFile, status
from starlette.concurrency import run_in_threadpool

from app.api.deps import CurrentUser, RepoDep, SettingsDep, limiter
from app.core.errors import ValidationFailed
from app.schemas import UploadedImage, UploadResponse
from app.services import storage

router = APIRouter(tags=["uploads"])


@router.post("/uploads", response_model=UploadResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def upload_images(
    request: Request,
    user: CurrentUser,
    settings: SettingsDep,
    repo: RepoDep,
    files: list[UploadFile] = File(..., description="JPEG, PNG or WebP photos"),
) -> UploadResponse:
    if not files:
        raise ValidationFailed("Attach at least one photo")
    if len(files) > settings.max_images_per_inspection:
        raise ValidationFailed(f"At most {settings.max_images_per_inspection} photos at a time")

    limit = settings.max_upload_mb * 1024 * 1024
    images = []
    for file in files:
        data = await file.read(limit + 1)  # read one byte past the limit to detect oversize files
        name = file.filename or "photo"
        key = await run_in_threadpool(storage.save, user["id"], data, name, repo)
        images.append(UploadedImage(key=key, url=storage.url_for(key)))
    return UploadResponse(images=images)


# Served outside the API prefix at /uploads/<key>, the URL format stored in reports.
files_router = APIRouter(tags=["uploads"])


@files_router.get("/uploads/{key:path}", include_in_schema=False)
def get_image(key: str, repo: RepoDep) -> Response:
    """Photo files. Keys are unguessable (random UUIDs), like links to the public report."""
    data, content_type = storage.load(key, repo)
    return Response(content=data, media_type=content_type)
