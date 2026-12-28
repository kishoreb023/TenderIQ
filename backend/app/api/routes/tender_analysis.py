from fastapi import APIRouter, Depends, HTTPException, Body, BackgroundTasks
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.tender import Tender
from app.models.tender_analysis import TenderAnalysis
from app.models.tender_document import TenderDocument
from app.schemas.tender_analysis import TenderAnalysisResponse
from app.services.ai.tender_analysis_service import TenderAnalysisService


router = APIRouter(
    prefix="/tenders",
    tags=["Tender AI Analysis"]
)


@router.post(
    "/documents/{document_id}/analyze"
)
@router.post(
    "/documents/{document_id}/re-analyze"
)
def analyze_document(
    document_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    document = db.query(TenderDocument).filter(TenderDocument.id == document_id).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    tender = db.query(Tender).filter(Tender.id == document.tender_id).first()

    # Update statuses to processing synchronously
    document.extraction_status = "processing"
    if tender:
        tender.status = "processing"
    db.commit()

    background_tasks.add_task(TenderAnalysisService.run_background_analysis, document_id)

    return {
        "success": True,
        "message": "AI analysis started in background.",
        "status": "processing",
        "document_id": document_id
    }


@router.get(
    "/documents/{document_id}/history",
    response_model=list[TenderAnalysisResponse]
)
def get_analysis_history(
    document_id: int,
    db: Session = Depends(get_db)
):
    return TenderAnalysisService.get_analysis_history(db, document_id)


@router.patch(
    "/analyses/{analysis_id}/checklist"
)
def update_checklist_item(
    analysis_id: int,
    item_index: int = Body(...),
    status: str = Body(...), # "Pending" | "In Progress" | "Completed" | "Not Applicable"
    db: Session = Depends(get_db)
):
    analysis = db.query(TenderAnalysis).filter(TenderAnalysis.id == analysis_id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis record not found")

    checklist = list(analysis.bid_checklist or [])
    if item_index < 0 or item_index >= len(checklist):
        raise HTTPException(status_code=400, detail="Invalid checklist item index")

    item = checklist[item_index]
    if isinstance(item, dict):
        item["status"] = status
    elif isinstance(item, str):
        checklist[item_index] = {"task": item, "priority": "Medium", "status": status}

    analysis.bid_checklist = checklist
    db.commit()
    db.refresh(analysis)

    return {"message": "Checklist status updated successfully", "bid_checklist": analysis.bid_checklist}