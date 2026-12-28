from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.tender import TenderCreate, TenderResponse, TenderUpdate
from app.services.tender_service import TenderService


router = APIRouter(
    prefix="/tenders",
    tags=["Tenders"]
)


@router.post("/", response_model=TenderResponse)
def create_tender(
    tender_data: TenderCreate,
    db: Session = Depends(get_db)
):
    try:
        return TenderService.create_tender(db, tender_data)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/dashboard/stats")
def get_dashboard_stats(
    company_id: int | None = None,
    db: Session = Depends(get_db)
):
    return TenderService.get_dashboard_stats(db, company_id=company_id)


@router.get("/compare")
def compare_tenders(
    ids: str = Query(..., description="Comma-separated tender IDs, e.g., 1,2,3"),
    company_id: int | None = Query(None, description="Optional company ID filter"),
    db: Session = Depends(get_db)
):
    try:
        id_list = [int(i.strip()) for i in ids.split(",") if i.strip().isdigit()]
        if not id_list:
            raise HTTPException(status_code=400, detail="Invalid tender IDs provided")
        comparison = TenderService.compare_tenders(db, id_list)
        if company_id is not None and isinstance(comparison, dict) and "tenders" in comparison:
            comparison["tenders"] = [
                t for t in comparison["tenders"]
                if isinstance(t, dict) and t.get("company_id") == company_id
            ]
        return comparison
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")


@router.get("/", response_model=list[TenderResponse])
def get_tenders(
    company_id: int | None = None,
    status: str | None = None,
    search: str | None = None,
    risk_level: str | None = None,
    min_value: float | None = None,
    max_value: float | None = None,
    min_suitability: float | None = None,
    sort_by: str | None = "newest",
    db: Session = Depends(get_db)
):
    return TenderService.get_tenders(
        db,
        company_id=company_id,
        status=status,
        search=search,
        risk_level=risk_level,
        min_value=min_value,
        max_value=max_value,
        min_suitability=min_suitability,
        sort_by=sort_by
    )


@router.get("/{tender_id}", response_model=TenderResponse)
def get_tender(
    tender_id: int,
    company_id: int | None = Query(None, description="Optional company ID to enforce isolation"),
    db: Session = Depends(get_db)
):
    tender = TenderService.get_tender(db, tender_id)
    if tender is None:
        raise HTTPException(status_code=404, detail="Tender not found")
    if company_id is not None and tender.company_id is not None and tender.company_id != company_id:
        raise HTTPException(status_code=403, detail="Access denied: tender belongs to another company")
    return tender


@router.put("/{tender_id}", response_model=TenderResponse)
def update_tender(
    tender_id: int,
    tender_data: TenderUpdate,
    db: Session = Depends(get_db)
):
    try:
        return TenderService.update_tender(db, tender_id, tender_data)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.delete("/{tender_id}")
def delete_tender(
    tender_id: int,
    db: Session = Depends(get_db)
):
    try:
        return TenderService.delete_tender(db, tender_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))