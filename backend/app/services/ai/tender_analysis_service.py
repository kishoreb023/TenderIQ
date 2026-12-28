import logging
import re
from sqlalchemy.orm import Session

from app.models.company import Company
from app.models.tender import Tender
from app.models.tender_analysis import TenderAnalysis
from app.models.tender_document import TenderDocument
from app.services.ai.tender_analyzer import analyze_tender
from app.services.company_matcher import CompanyMatcher
from app.services.suitability_scorer import SuitabilityScorer
from app.services.risk_engine import RiskEngine
from app.services.missing_info_engine import MissingInfoEngine

logger = logging.getLogger(__name__)


def sanitize_nul(val):
    if isinstance(val, str):
        return val.replace("\x00", "")
    elif isinstance(val, dict):
        return {k: sanitize_nul(v) for k, v in val.items()}
    elif isinstance(val, list):
        return [sanitize_nul(item) for item in val]
    return val


class TenderAnalysisService:

    @staticmethod
    def analyze_document(
        db: Session,
        document_id: int
    ) -> TenderAnalysis:

        # 1. Fetch document
        document = (
            db.query(TenderDocument)
            .filter(TenderDocument.id == document_id)
            .first()
        )

        if document is None:
            raise ValueError("Document not found")

        if not document.extracted_text:
            raise ValueError("No extracted text available")

        # Fetch associated tender and company
        tender = db.query(Tender).filter(Tender.id == document.tender_id).first()
        company = db.query(Company).filter(Company.id == tender.company_id).first() if tender else None

        # Re-extract rule-based parameters with page numbers from extracted_pages
        # Re-extract rule-based parameters with page numbers from extracted_pages
        extracted_pages = document.extracted_pages if document.extracted_pages else []
        from app.utils.tender.information_extractor import extract_tender_information, build_canonical_tender_store
        rule_extracted = extract_tender_information(document.extracted_text, pages=extracted_pages)

        # Merge database tender info with document rule extraction
        extracted_info = {
            "tender_number": tender.tender_number if tender and tender.tender_number else rule_extracted.get("tender_number"),
            "nit_number": tender.nit_number if tender and tender.nit_number else rule_extracted.get("nit_number"),
            "title": tender.title if tender and tender.title else rule_extracted.get("title"),
            "issuing_authority": tender.issuing_authority if tender and tender.issuing_authority else rule_extracted.get("issuing_authority"),
            "department": tender.department if tender and tender.department else rule_extracted.get("department"),
            "project_location": tender.project_location if tender and tender.project_location else rule_extracted.get("project_location"),
            "state": rule_extracted.get("state"),
            "project_length_km": tender.project_length_km if tender and tender.project_length_km is not None else rule_extracted.get("project_length_km"),
            "project_cost_cr": tender.project_cost_cr if tender and tender.project_cost_cr is not None else rule_extracted.get("estimated_cost_cr"),
            "estimated_cost": rule_extracted.get("estimated_cost") or (f"₹{tender.project_cost_cr:g} Crore" if tender and tender.project_cost_cr else None),
            "bid_amount": None,  # STRICTLY None — bidder has not quoted
            "quoted_amount": None,
            "emd_amount": tender.emd_amount if tender and tender.emd_amount else rule_extracted.get("emd_amount"),
            "tender_fee": tender.tender_fee if tender and tender.tender_fee else rule_extracted.get("tender_fee"),
            "performance_security": tender.performance_security if tender and tender.performance_security else rule_extracted.get("performance_security"),
            "submission_deadline": tender.submission_deadline if tender and tender.submission_deadline else rule_extracted.get("submission_deadline"),
            "bid_start_date": tender.bid_start_date if tender and tender.bid_start_date else rule_extracted.get("bid_start_date"),
            "bid_end_date": tender.bid_end_date if tender and tender.bid_end_date else rule_extracted.get("bid_end_date"),
            "bid_opening_date": tender.bid_opening_date if tender and tender.bid_opening_date else rule_extracted.get("bid_opening_date"),
            "technical_bid_opening_date": rule_extracted.get("technical_bid_opening_date"),
            "project_duration": rule_extracted.get("project_duration") or rule_extracted.get("completion_period"),
            "completion_period": rule_extracted.get("completion_period"),
            "minimum_turnover": tender.minimum_turnover if tender and tender.minimum_turnover else rule_extracted.get("minimum_turnover"),
            "minimum_experience": tender.minimum_experience if tender and tender.minimum_experience else rule_extracted.get("minimum_experience"),
            "required_documents": rule_extracted.get("required_documents", []),
            "sources": rule_extracted.get("sources", {}),
            "payment_terms": rule_extracted.get("payment_terms"),
            "liquidated_damages": rule_extracted.get("liquidated_damages"),
            "defect_liability_period": rule_extracted.get("defect_liability_period"),
        }

        # Build single source of truth CanonicalTenderStore
        canonical_store = build_canonical_tender_store(extracted_info)

        # Update tender fields if missing
        if tender:
            from app.repositories.tender_repository import TenderRepository
            TenderRepository.update_extracted_information(db, tender, rule_extracted)

        # 2. Run AI analysis
        ai_result = analyze_tender(document.extracted_text, extracted_info)

        # Sync normalized AI analysis fields back to extracted_info and canonical_store
        ov = ai_result.get("tender_overview") or {}
        fin = ai_result.get("financial_details") or {}
        dt_sec = ai_result.get("important_dates") or {}
        el_sec = ai_result.get("eligibility") or {}

        if fin.get("estimated_cost") and fin.get("estimated_cost") != "Not identified":
            extracted_info["estimated_cost"] = fin.get("estimated_cost")
            m_cost = re.search(r"([\d,\.]+)\s*(Crore|Cr\.?|Lakh|Lakhs)", fin.get("estimated_cost"), re.IGNORECASE)
            if m_cost:
                try:
                    num = float(m_cost.group(1).replace(",", ""))
                    unit_str = m_cost.group(2)
                    extracted_info["project_cost_cr"] = round(num / 100.0, 4) if "lakh" in unit_str.lower() else num
                    extracted_info["estimated_cost_cr"] = extracted_info["project_cost_cr"]
                except ValueError:
                    pass

        if ov.get("duration") and ov.get("duration") != "Not identified":
            extracted_info["project_duration"] = ov.get("duration")
            extracted_info["completion_period"] = ov.get("duration")

        if ov.get("issuing_authority") and ov.get("issuing_authority") != "Not identified":
            extracted_info["issuing_authority"] = ov.get("issuing_authority")

        if ov.get("location") and ov.get("location") != "Not identified":
            extracted_info["project_location"] = ov.get("location")

        if el_sec.get("minimum_turnover") and el_sec.get("minimum_turnover") != "Not identified":
            extracted_info["minimum_turnover"] = el_sec.get("minimum_turnover")

        if el_sec.get("experience") and el_sec.get("experience") != "Not identified":
            extracted_info["minimum_experience"] = el_sec.get("experience")

        # Refresh canonical store with synced info
        canonical_store = build_canonical_tender_store(extracted_info)

        # 3. Run Company Profile Matching Engine
        company_match = CompanyMatcher.match_company_to_tender(company, extracted_info, ai_result)

        # 4. Run Risk Engine — rule-based risks using canonical_store + extracted_info
        rule_risks = RiskEngine.analyze_risks(extracted_info, document.extracted_text, canonical_store=canonical_store)
        ai_risks = ai_result.get("risks", [])

        # Merge: prefer AI risks, add rule risks that are not duplicated
        existing_risk_texts = {ar.get("risk", "").lower() for ar in ai_risks}
        deduped_rule_risks = [
            r for r in rule_risks
            if not any(
                r["risk"].lower() in existing or existing in r["risk"].lower()
                for existing in existing_risk_texts
            )
        ]
        combined_risks = ai_risks + deduped_rule_risks

        # 5. Run Missing Info Engine — using canonical_store
        rule_missing = MissingInfoEngine.detect_missing_information(
            extracted_info,
            extracted_text=document.extracted_text or "",
            canonical_store=canonical_store
        )
        ai_missing = ai_result.get("missing_information", [])
        # Deduplicate
        seen = set()
        combined_missing = []
        for item in rule_missing + ai_missing:
            key = item.strip().lower()[:60]
            if key not in seen:
                seen.add(key)
                combined_missing.append(item)

        # 6. Run Suitability Scoring Engine & Unified Risk Model
        suitability = SuitabilityScorer.calculate_suitability_score(company_match, combined_risks, combined_missing, extracted_info)
        risk_summary = RiskEngine.calculate_overall_risk(combined_risks)

        # 7. Run Deterministic Rule-Based Bid Decision Engine
        from app.services.bid_decision_engine import BidDecisionEngine
        bid_decision = BidDecisionEngine.evaluate_bid_decision(
            company_match,
            suitability,
            combined_risks,
            combined_missing,
            extracted_info
        )

        # Attach computed intelligence back into payload
        ai_result["canonical_store"] = canonical_store.model_dump()
        ai_result["company_match"] = company_match
        ai_result["suitability_score"] = suitability
        ai_result["risks"] = combined_risks
        ai_result["missing_information"] = combined_missing
        ai_result["bid_decision"] = bid_decision
        ai_result["source_references"] = extracted_info.get("sources", {})


        # 8. Update Tender model stats with canonical values
        if tender:
            tender.suitability_score = suitability.get("overall_score")
            tender.risk_level = risk_summary.get("level", "Low")
            tender.status = "analyzed"
            
            ov = ai_result.get("tender_overview") or {}
            fin = ai_result.get("financial_details") or {}
            dt_sec = ai_result.get("important_dates") or {}
            el_sec = ai_result.get("eligibility") or {}

            if ov.get("issuing_authority") and ov.get("issuing_authority") != "Not identified":
                tender.issuing_authority = ov.get("issuing_authority")
            if ov.get("location") and ov.get("location") != "Not identified":
                tender.project_location = ov.get("location")
            if fin.get("emd") and fin.get("emd") != "Not identified":
                tender.emd_amount = fin.get("emd")
            if fin.get("tender_fee") and fin.get("tender_fee") != "Not identified":
                tender.tender_fee = fin.get("tender_fee")
            if dt_sec.get("submission_deadline") and dt_sec.get("submission_deadline") != "Not identified":
                tender.submission_deadline = dt_sec.get("submission_deadline")
            if dt_sec.get("bid_opening_date") and dt_sec.get("bid_opening_date") != "Not identified":
                tender.bid_opening_date = dt_sec.get("bid_opening_date")
            if el_sec.get("minimum_turnover") and el_sec.get("minimum_turnover") != "Not identified":
                tender.minimum_turnover = el_sec.get("minimum_turnover")
            if el_sec.get("experience") and el_sec.get("experience") != "Not identified":
                tender.minimum_experience = el_sec.get("experience")

            # Extract numeric cost for project_cost_cr
            cost_str = fin.get("estimated_cost") or ""
            if "crore" in cost_str.lower() or "cr" in cost_str.lower():
                m_cr = re.search(r"([\d,\.]+)", cost_str)
                if m_cr:
                    try:
                        tender.project_cost_cr = float(m_cr.group(1).replace(",", ""))
                    except ValueError:
                        pass
            db.commit()

        # 9. Create and store TenderAnalysis record (sanitized against NUL chars)
        ai_result_clean = sanitize_nul(ai_result)
        company_match_clean = sanitize_nul(company_match)
        suitability_clean = sanitize_nul(suitability)
        combined_risks_clean = sanitize_nul(combined_risks)
        combined_missing_clean = sanitize_nul(combined_missing)
        bid_decision_clean = sanitize_nul(bid_decision)

        analysis = TenderAnalysis(
            tender_id=document.tender_id,
            document_id=document.id,
            analysis_text=ai_result_clean,
            model_used="qwen2.5:7b",
            overview=ai_result_clean.get("tender_overview"),
            financial_details=ai_result_clean.get("financial_details"),
            dates=ai_result_clean.get("important_dates"),
            eligibility=ai_result_clean.get("eligibility"),
            technical_requirements=ai_result_clean.get("technical_requirements"),
            required_documents=ai_result_clean.get("required_documents"),
            company_match=company_match_clean,
            suitability_score=suitability_clean,
            risks=combined_risks_clean,
            missing_information=combined_missing_clean,
            bid_checklist=ai_result_clean.get("bid_checklist"),
            bid_decision=bid_decision_clean,
            source_references=sanitize_nul(extracted_info.get("sources", {}))
        )

        db.add(analysis)
        db.commit()
        db.refresh(analysis)

        return analysis

    @staticmethod
    def get_analysis(
        db: Session,
        document_id: int
    ) -> TenderAnalysis | None:
        """
        Get latest analysis for a document.
        """
        return (
            db.query(TenderAnalysis)
            .filter(
                TenderAnalysis.document_id == document_id
            )
            .order_by(
                TenderAnalysis.created_at.desc()
            )
            .first()
        )

    @staticmethod
    def get_analysis_history(
        db: Session,
        document_id: int
    ) -> list[TenderAnalysis]:
        """
        Get all analysis history entries for a document.
        """
        return (
            db.query(TenderAnalysis)
            .filter(
                TenderAnalysis.document_id == document_id
            )
            .order_by(
                TenderAnalysis.created_at.desc()
            )
            .all()
        )

    @staticmethod
    def run_background_analysis(document_id: int):
        """
        Background task worker for FastAPI BackgroundTasks.
        Opens an isolated DB session, runs analyze_document,
        updates status to 'analyzed' or 'analysis_failed', and safely closes DB session.
        """
        from app.database.session import SessionLocal
        db = SessionLocal()
        try:
            document = db.query(TenderDocument).filter(TenderDocument.id == document_id).first()
            if not document:
                logger.error(f"[AI_BACKGROUND] Document #{document_id} not found")
                return

            tender = db.query(Tender).filter(Tender.id == document.tender_id).first()

            # Set status to processing
            document.extraction_status = "processing"
            if tender:
                tender.status = "processing"
            db.commit()

            logger.info(f"[AI_BACKGROUND] Starting AI analysis for Document #{document_id} (Tender #{document.tender_id})")

            # Run full AI analysis pipeline
            analysis = TenderAnalysisService.analyze_document(db, document_id)

            # Update statuses on completion
            document.extraction_status = "analyzed"
            if tender:
                tender.status = "analyzed"
            db.commit()

            logger.info(f"[AI_BACKGROUND] AI analysis completed for Document #{document_id}, Analysis #{analysis.id}")

        except Exception as e:
            db.rollback()
            logger.exception(f"[AI_BACKGROUND] AI analysis failed for Document #{document_id}: {str(e)}")

            try:
                document = db.query(TenderDocument).filter(TenderDocument.id == document_id).first()
                if document:
                    document.extraction_status = "analysis_failed"
                tender = db.query(Tender).filter(Tender.id == document.tender_id).first() if document else None
                if tender and tender.status == "processing":
                    tender.status = "analysis_failed"
                db.commit()
            except Exception as inner_e:
                logger.exception(f"[AI_BACKGROUND] Failed to record failure status for Document #{document_id}: {str(inner_e)}")

        finally:
            db.close()