from fastapi import APIRouter, File, Request, UploadFile, status
from starlette.concurrency import run_in_threadpool

from app.api.deps import CurrentUser, SettingsDep, limiter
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
        key = await run_in_threadpool(storage.save, user["id"], data, name)
        images.append(UploadedImage(key=key, url=storage.url_for(key)))
    return UploadResponse(images=images)
