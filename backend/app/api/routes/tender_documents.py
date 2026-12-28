import os
import uuid
import logging
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

from app.database.session import get_db
from app.models.tender import Tender
from app.schemas.tender_analysis import TenderAnalysisResponse
from app.schemas.tender_document import TenderDocumentResponse
from app.services.ai.tender_analysis_service import TenderAnalysisService
from app.services.tender_document_service import TenderDocumentService

UPLOAD_DIR = "uploads"
MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB

router = APIRouter(
    prefix="/tenders",
    tags=["Tender Documents"]
)


@router.get(
    "/{tender_id}/documents",
    response_model=list[TenderDocumentResponse]
)
def get_documents(
    tender_id: int,
    company_id: int | None = None,
    db: Session = Depends(get_db)
):
    try:
        tender = db.query(Tender).filter(Tender.id == tender_id).first()
        if tender is None:
            raise HTTPException(status_code=404, detail="Tender not found")
        if company_id is not None and tender.company_id is not None and tender.company_id != company_id:
            raise HTTPException(status_code=403, detail="Access denied: tender belongs to another company")
        return TenderDocumentService.get_documents(db, tender_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get(
    "/documents/{document_id}",
    response_model=TenderDocumentResponse
)
def get_document(
    document_id: int,
    db: Session = Depends(get_db)
):
    try:
        return TenderDocumentService.get_document(db, document_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get(
    "/documents/{document_id}/status"
)
def get_document_status(
    document_id: int,
    db: Session = Depends(get_db)
):
    try:
        document = TenderDocumentService.get_document(db, document_id)
        tender = db.query(Tender).filter(Tender.id == document.tender_id).first()
        analysis = TenderAnalysisService.get_analysis(db, document_id)

        status = document.extraction_status or "uploaded"
        if status not in ["processing", "analysis_failed"] and analysis is not None:
            status = "analyzed"

        return {
            "document_id": document.id,
            "tender_id": document.tender_id,
            "status": status,
            "extraction_status": document.extraction_status,
            "tender_status": tender.status if tender else None,
            "has_analysis": analysis is not None,
            "analysis_id": analysis.id if analysis else None,
            "error": "AI analysis failed or encountered an error. Please retry." if status == "analysis_failed" else None
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.delete(
    "/documents/{document_id}"
)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db)
):
    try:
        return TenderDocumentService.delete_document(db, document_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post(
    "/{tender_id}/documents",
    response_model=TenderDocumentResponse
)
def upload_document(
    tender_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # 1. Validate file extension
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF documents (.pdf) are allowed."
        )

    # 2. Validate MIME type
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=400,
            detail="Invalid file format. Please upload a valid PDF file."
        )

    # 3. Path traversal & safe filename generation
    clean_original_filename = os.path.basename(file.filename)
    safe_filename = f"{uuid.uuid4().hex}_{clean_original_filename}"
    
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    file_path = os.path.join(UPLOAD_DIR, safe_filename)

    try:
        # Read file contents and validate file size
        file_bytes = file.file.read()
        if len(file_bytes) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"File size exceeds maximum allowed limit of {MAX_FILE_SIZE // (1024 * 1024)}MB."
            )

        if len(file_bytes) == 0:
            raise HTTPException(
                status_code=400,
                detail="Uploaded PDF document is empty (0 bytes)."
            )

        with open(file_path, "wb") as buffer:
            buffer.write(file_bytes)

        # Store document and run structured text extraction
        return TenderDocumentService.create_document(
            db,
            tender_id=tender_id,
            file_name=clean_original_filename,
            file_path=file_path,
            file_type=file.content_type,
            extracted_text=None
        )

    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to process document: {str(e)}"
        )


@router.post(
    "/upload_auto"
)
def upload_tender_pdf_auto(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    company_id: int | None = None,
    db: Session = Depends(get_db)
):
    if company_id is None:
        raise HTTPException(
            status_code=400,
            detail="company_id parameter is required."
        )
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF documents (.pdf) are allowed."
        )

    clean_original_filename = os.path.basename(file.filename)
    safe_filename = f"{uuid.uuid4().hex}_{clean_original_filename}"
    
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    file_path = os.path.join(UPLOAD_DIR, safe_filename)

    try:
        file_bytes = file.file.read()
        if len(file_bytes) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail=f"File size exceeds maximum allowed limit of {MAX_FILE_SIZE // (1024 * 1024)}MB."
            )

        if len(file_bytes) == 0:
            raise HTTPException(
                status_code=400,
                detail="Uploaded PDF document is empty (0 bytes)."
            )

        with open(file_path, "wb") as buffer:
            buffer.write(file_bytes)

        result = TenderDocumentService.create_tender_from_pdf(
            db,
            file_name=clean_original_filename,
            file_path=file_path,
            file_type=file.content_type or "application/pdf",
            company_id=company_id
        )

        background_tasks.add_task(
            TenderAnalysisService.run_background_analysis,
            result["document"].id
        )

        return {
            "success": True,
            "status": "processing",
            "message": "✨ Tender & Document Created Successfully! AI analysis is processing in background.",
            "tender_id": result["tender"].id,
            "document_id": result["document"].id,
            "tender": result["tender"],
            "document": result["document"],
            "analysis": None
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to auto-create tender from PDF: {str(e)}"
        )


@router.get(
    "/documents/{document_id}/analysis",
    response_model=TenderAnalysisResponse
)
def get_document_analysis(
    document_id: int,
    db: Session = Depends(get_db)
):
    try:
        analysis = TenderAnalysisService.get_analysis(db, document_id)
        if analysis is None:
            raise HTTPException(
                status_code=404,
                detail="Analysis record not found for this document."
            )
        return analysis
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
