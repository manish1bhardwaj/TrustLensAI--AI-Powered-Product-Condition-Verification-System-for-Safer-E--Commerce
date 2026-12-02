from fastapi import APIRouter, Query

from app.schemas import CatalogDeviceOut, Category, MarketEstimate
from app.services import catalog, valuation
from app.services.device import infer_tier

router = APIRouter(prefix="/catalog", tags=["catalog"])


@router.get("/devices", response_model=list[CatalogDeviceOut])
def search_devices(
    q: str = Query(..., min_length=1, max_length=60),
    category: Category | None = None,
    limit: int = Query(10, ge=1, le=25),
) -> list[dict]:
    return [d.to_dict() for d in catalog.search(q, limit=limit, category=category)]


@router.get("/estimate", response_model=MarketEstimate)
def estimate_market_value(
    launch_price: float = Query(..., gt=0, le=1_000_000),
    release_year: int = Query(..., ge=1995, le=2100),
    category: Category = "smartphone",
    brand: str = Query("", max_length=60),
    catalog_id: str | None = Query(None, max_length=120),
) -> dict:
    """Mint-condition market value today, before any damage is considered."""
    device = catalog.get_device(catalog_id) if catalog_id else None
    return valuation.market_value(
        launch_price=launch_price,
        release_year=release_year,
        category=category,
        brand=brand or (device.brand if device else ""),
        tier=device.tier if device else infer_tier(category, launch_price),
        support_years=device.support_years if device else None,
    )
