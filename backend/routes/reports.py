import logging
from fastapi import APIRouter, Depends, HTTPException, status
from supabase import Client
from typing import List
from database import get_db
from schemas.report import ReportResponse
from services.auth import get_current_user
from services.severity import get_condition_details
from services.pricing import get_valuation_breakdown
from services.device_id import identify_device

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Reports"])


def _format_report(report: dict) -> dict:
    """Enrich report with actuarial valuation, device specs, and condition grading."""
    sev = report.get("severity", 0)
    base = report.get("base_price", 0.0)
    report_copy = dict(report)
    cond = get_condition_details(sev)
    report_copy["grade"] = cond["grade"]
    
    # Resolve device specs from explanation or base price
    explanation = report.get("explanation", "")
    dev_info = identify_device(text_input=explanation, user_price=base)
    report_copy["device_spec"] = dev_info.get("device")
    val = get_valuation_breakdown(base, sev, report.get("detections"), device_info=dev_info)
    report_copy["valuation"] = val
    report_copy["recommended_price"] = val["recommended_price"]
    
    dets = report.get("detections") or []
    det_confs = [d.get("confidence", 0.85) for d in dets if d.get("confidence")]
    avg_conf = (sum(det_confs) / len(det_confs)) if det_confs else 0.92
    report_copy["confidence_score"] = int(round(avg_conf * 100))
    
    return report_copy


@router.get("/reports", response_model=List[ReportResponse])
def get_reports(
    db: Client = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Fetch all reports for the authenticated user, newest first."""
    try:
        result = (
            db.table("reports")
            .select("*")
            .eq("user_id", current_user["id"])
            .order("created_at", desc=True)
            .execute()
        )
    except Exception as e:
        logger.exception("Failed to fetch reports for user %s: %s", current_user["id"], e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch reports"
        )
    return [_format_report(r) for r in (result.data or [])]


@router.get("/report/{report_id}", response_model=ReportResponse)
def get_report(
    report_id: int,
    db: Client = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Fetch a single report by ID (must belong to the authenticated user)."""
    try:
        result = (
            db.table("reports")
            .select("*")
            .eq("id", report_id)
            .eq("user_id", current_user["id"])
            .execute()
        )
    except Exception as e:
        logger.exception("Error fetching report %s: %s", report_id, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error fetching report: {str(e)}"
        )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Report not found"
        )

    return _format_report(result.data[0])


@router.delete("/report/{report_id}")
def delete_report(
    report_id: int,
    db: Client = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Delete a report by ID (must belong to the authenticated user)."""
    try:
        # Check ownership
        existing = (
            db.table("reports")
            .select("id")
            .eq("id", report_id)
            .eq("user_id", current_user["id"])
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Report not found or not owned by current user"
            )

        # Cascading delete of associated images first
        try:
            db.table("images").delete().eq("report_id", report_id).execute()
        except Exception as img_err:
            logger.warning("Could not delete child images for report %s: %s", report_id, img_err)

        # Delete report record
        db.table("reports").delete().eq("id", report_id).eq("user_id", current_user["id"]).execute()
        return {"success": True, "message": f"Report #{report_id} deleted successfully", "id": report_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to delete report %s: %s", report_id, e)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete report"
        )
