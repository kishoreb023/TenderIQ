import logging
from sqlalchemy.orm import Session

from app.repositories.tender_document_repository import TenderDocumentRepository
from app.repositories.tender_repository import TenderRepository
from app.utils.pdf_extractor import extract_pdf_content
from app.utils.tender.information_extractor import extract_tender_information

logger = logging.getLogger(__name__)


def sanitize_nul(val):
    if isinstance(val, str):
        return val.replace("\x00", "")
    elif isinstance(val, dict):
        return {k: sanitize_nul(v) for k, v in val.items()}
    elif isinstance(val, list):
        return [sanitize_nul(item) for item in val]
    return val


class TenderDocumentService:

    @staticmethod
    def create_document(
        db: Session,
        tender_id: int,
        file_name: str,
        file_path: str,
        file_type: str,
        extracted_text: str | None = None
    ):
        # Check whether tender exists
        tender = TenderRepository.get_by_id(db, tender_id)

        if tender is None:
            raise ValueError("Tender not found")

        # Extract text & pages from PDF if not provided
        page_count = None
        extracted_pages = None
        extraction_status = "text_extracted"

        if extracted_text is None:
            pdf_result = extract_pdf_content(file_path)

            extracted_text = pdf_result["extracted_text"]
            page_count = pdf_result["page_count"]
            extracted_pages = pdf_result["extracted_pages"]
            extraction_status = pdf_result["extraction_status"]

        # ---------------------------------------------------------
        # IMPORTANT:
        # PostgreSQL TEXT/JSON fields cannot contain NUL characters.
        # Remove NUL characters recursively from extracted content.
        # ---------------------------------------------------------
        extracted_text = sanitize_nul(extracted_text)
        extracted_pages = sanitize_nul(extracted_pages)

        # Extract structured tender information
        information = extract_tender_information(
            extracted_text,
            pages=extracted_pages
        )
        information = sanitize_nul(information)

        # Verify manual vs extracted values
        if tender.creation_source == "MANUAL":
            conflicts = []

            if (
                information.get("estimated_cost_cr") is not None
                and tender.project_cost_cr is not None
            ):
                if abs(
                    information["estimated_cost_cr"]
                    - tender.project_cost_cr
                ) > 0.01:
                    conflicts.append(
                        f"Estimated Cost "
                        f"(Manual: ₹{tender.project_cost_cr:g} Cr "
                        f"vs PDF: ₹{information['estimated_cost_cr']:g} Cr)"
                    )

            if (
                information.get("emd_amount")
                and tender.emd_amount
                and information["emd_amount"].strip().lower()
                != tender.emd_amount.strip().lower()
            ):
                conflicts.append(
                    f"EMD Amount "
                    f"(Manual: {tender.emd_amount} "
                    f"vs PDF: {information['emd_amount']})"
                )

            if (
                information.get("tender_number")
                and tender.tender_number
                and information["tender_number"].strip().lower()
                != tender.tender_number.strip().lower()
            ):
                conflicts.append(
                    f"Tender Number "
                    f"(Manual: {tender.tender_number} "
                    f"vs PDF: {information['tender_number']})"
                )

            if (
                information.get("submission_deadline")
                and tender.submission_deadline
                and information["submission_deadline"].strip().lower()
                != tender.submission_deadline.strip().lower()
            ):
                conflicts.append(
                    f"Submission Deadline "
                    f"(Manual: {tender.submission_deadline} "
                    f"vs PDF: {information['submission_deadline']})"
                )

            if (
                information.get("issuing_authority")
                and tender.issuing_authority
                and information["issuing_authority"].strip().lower()
                != tender.issuing_authority.strip().lower()
            ):
                conflicts.append(
                    f"Issuing Authority "
                    f"(Manual: {tender.issuing_authority} "
                    f"vs PDF: {information['issuing_authority']})"
                )

            if conflicts:
                tender.verification_status = "CONFLICT — REVIEW REQUIRED"
            else:
                tender.verification_status = "VERIFIED"

        else:
            # Update tender record with extracted information
            TenderRepository.update_extracted_information(
                db,
                tender,
                information
            )

        # Save document
        return TenderDocumentRepository.create(
            db,
            tender_id=tender_id,
            file_name=file_name,
            file_path=file_path,
            file_type=file_type,
            extracted_text=extracted_text,
            extraction_status=extraction_status,
            page_count=page_count,
            extracted_pages=extracted_pages
        )

    @staticmethod
    def create_tender_from_pdf(
        db: Session,
        file_name: str,
        file_path: str,
        file_type: str,
        company_id: int
    ):
        from app.schemas.tender import TenderCreate

        logger.info(f"[UPLOAD] File received: {file_name}")
        logger.info(f"[UPLOAD] PDF saved: {file_path}")

        # ---------------------------------------------------------
        # 1. Extract PDF content
        # ---------------------------------------------------------
        logger.info("[PDF] Text extraction started")
        pdf_result = extract_pdf_content(file_path)

        extracted_text = pdf_result["extracted_text"]
        page_count = pdf_result["page_count"]
        extracted_pages = pdf_result["extracted_pages"]

        # ---------------------------------------------------------
        # 2. Remove NUL characters recursively
        # ---------------------------------------------------------
        extracted_text = sanitize_nul(extracted_text)
        extracted_pages = sanitize_nul(extracted_pages)
        logger.info(f"[PDF] Text extraction completed (pages={page_count})")

        # ---------------------------------------------------------
        # 3. Extract structured tender information
        # ---------------------------------------------------------
        information = extract_tender_information(
            extracted_text,
            pages=extracted_pages
        )
        information = sanitize_nul(information)

        # ---------------------------------------------------------
        # 4. Check whether tender already exists for THIS company
        # ---------------------------------------------------------
        logger.info("[TENDER] Automatic tender creation started")
        tender_number = information.get("tender_number")
        existing_tender = None

        if tender_number:
            from app.models.tender import Tender

            existing_tender = (
                db.query(Tender)
                .filter(
                    Tender.tender_number == tender_number,
                    Tender.company_id == company_id
                )
                .first()
            )

        # ---------------------------------------------------------
        # 5. Update existing tender OR create new tender with processing status
        # ---------------------------------------------------------
        if existing_tender:
            tender = existing_tender
            tender.status = "Open"

            TenderRepository.update_extracted_information(
                db,
                tender,
                information
            )

        else:
            clean_title = (
                information.get("title")
                or file_name.rsplit(".", 1)[0]
                .replace("_", " ")
                .title()
            )

            tender_data = TenderCreate(
                company_id=company_id,

                title=clean_title,

                tender_number=information.get(
                    "tender_number"
                ),

                nit_number=information.get(
                    "nit_number"
                ),

                issuing_authority=information.get(
                    "issuing_authority"
                ),

                department=information.get(
                    "department"
                ),

                project_location=information.get(
                    "project_location"
                ),

                project_length_km=information.get(
                    "project_length_km"
                ),

                project_cost_cr=information.get(
                    "estimated_cost_cr"
                ),

                emd_amount=information.get(
                    "emd_amount"
                ),

                tender_fee=information.get(
                    "tender_fee"
                ),

                performance_security=information.get(
                    "performance_security"
                ),

                submission_deadline=information.get(
                    "submission_deadline"
                ),

                bid_start_date=information.get(
                    "bid_start_date"
                ),

                bid_end_date=information.get(
                    "bid_end_date"
                ),

                bid_opening_date=information.get(
                    "bid_opening_date"
                ),

                minimum_turnover=information.get(
                    "minimum_turnover"
                ),

                minimum_experience=information.get(
                    "minimum_experience"
                ),

                tender_source_link=(
                    information.get("source_url")
                    or information.get("tender_source_link")
                ),

                source_url=information.get(
                    "source_url"
                ),

                creation_source="PDF_AUTOMATIC",

                verification_status=(
                    information.get("verification_status")
                    or "NEEDS REVIEW"
                ),

                status="Open"
            )

            tender = TenderRepository.create(
                db,
                tender_data
            )

        logger.info(f"[TENDER] Tender created/updated: id={tender.id}")

        # ---------------------------------------------------------
        # 6. Create tender document with text_extracted status
        # ---------------------------------------------------------
        document = TenderDocumentRepository.create(
            db,
            tender_id=tender.id,
            file_name=file_name,
            file_path=file_path,
            file_type=file_type,
            extracted_text=extracted_text,
            extraction_status="text_extracted",
            page_count=page_count,
            extracted_pages=extracted_pages
        )

        return {
            "tender": tender,
            "document": document,
            "analysis": None
        }

    @staticmethod
    def get_documents(
        db: Session,
        tender_id: int
    ):
        tender = TenderRepository.get_by_id(
            db,
            tender_id
        )

        if tender is None:
            raise ValueError("Tender not found")

        return TenderDocumentRepository.get_all(
            db,
            tender_id
        )

    @staticmethod
    def get_document(
        db: Session,
        document_id: int
    ):
        document = TenderDocumentRepository.get_by_id(
            db,
            document_id
        )

        if document is None:
            raise ValueError("Document not found")

        return document

    @staticmethod
    def delete_document(
        db: Session,
        document_id: int
    ):
        import os
        document = TenderDocumentRepository.get_by_id(
            db,
            document_id
        )

        if document is None:
            raise ValueError("Document not found")

        if document.file_path and os.path.exists(document.file_path):
            try:
                os.remove(document.file_path)
                logger.info(f"[DELETE] Removed physical document file: {document.file_path}")
            except OSError as e:
                logger.warning(f"[DELETE] Failed to remove physical document file {document.file_path}: {e}")

        TenderDocumentRepository.delete(
            db,
            document
        )

        return {
            "success": True,
            "document_id": document_id,
            "message": "Document deleted successfully"
        }