from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import datetime, timedelta

from app.repositories.tender_repository import TenderRepository
from app.repositories.company_repository import CompanyRepository
from app.models.tender import Tender
from app.models.tender_analysis import TenderAnalysis
from app.schemas.tender import TenderCreate, TenderUpdate


class TenderService:

    @staticmethod
    def create_tender(
        db: Session,
        tender_data: TenderCreate
    ):
        company = CompanyRepository.get_by_id(db, tender_data.company_id)
        if company is None:
            raise ValueError("Company not found")

        return TenderRepository.create(db, tender_data)

    @staticmethod
    def get_tenders(
        db: Session,
        company_id: int | None = None,
        status: str | None = None,
        search: str | None = None,
        risk_level: str | None = None,
        min_value: float | None = None,
        max_value: float | None = None,
        min_suitability: float | None = None,
        sort_by: str | None = "newest"
    ):
        return TenderRepository.get_all(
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

    @staticmethod
    def get_tender(
        db: Session,
        tender_id: int
    ):
        return TenderRepository.get_by_id(db, tender_id)

    @staticmethod
    def update_tender(
        db: Session,
        tender_id: int,
        tender_data: TenderUpdate
    ):
        tender = TenderRepository.get_by_id(db, tender_id)
        if tender is None:
            raise ValueError("Tender not found")

        if tender_data.company_id is not None:
            company = CompanyRepository.get_by_id(db, tender_data.company_id)
            if company is None:
                raise ValueError("Company not found")

        return TenderRepository.update(db, tender, tender_data)

    @staticmethod
    def delete_tender(
        db: Session,
        tender_id: int
    ):
        import os
        import logging
        logger = logging.getLogger(__name__)

        tender = TenderRepository.get_by_id(db, tender_id)
        if tender is None:
            raise ValueError("Tender not found")

        # Safely delete physical document files associated with this tender
        if hasattr(tender, "documents") and tender.documents:
            for doc in tender.documents:
                if doc.file_path and os.path.exists(doc.file_path):
                    try:
                        os.remove(doc.file_path)
                        logger.info(f"[DELETE] Removed physical document file: {doc.file_path}")
                    except OSError as e:
                        logger.warning(f"[DELETE] Failed to remove physical document file {doc.file_path}: {e}")

        TenderRepository.delete(db, tender)
        return {
            "success": True,
            "tender_id": tender_id,
            "message": "Tender deleted successfully"
        }

    @staticmethod
    def get_dashboard_stats(db: Session, company_id: int | None = None) -> dict:
        query = db.query(Tender)
        if company_id is not None:
            query = query.filter(Tender.company_id == company_id)
        tenders = query.all()
        total_tenders = len(tenders)
        active_tenders = len([t for t in tenders if t.status != "closed"])
        analyzed_tenders = len([t for t in tenders if t.status == "analyzed"])
        high_risk_tenders = len([t for t in tenders if t.risk_level in ["High", "high", "Critical"]])
        suitable_tenders = len([t for t in tenders if t.suitability_score and t.suitability_score >= 65])

        total_value_cr = sum([t.project_cost_cr for t in tenders if t.project_cost_cr is not None])
        scores = [t.suitability_score for t in tenders if t.suitability_score is not None]
        avg_score = round(sum(scores) / len(scores), 1) if scores else 0.0

        status_counts = {}
        risk_counts = {}
        for t in tenders:
            st = t.status or "new"
            status_counts[st] = status_counts.get(st, 0) + 1

            rk = t.risk_level or "Unanalyzed"
            risk_counts[rk] = risk_counts.get(rk, 0) + 1

        recent = sorted(tenders, key=lambda x: x.created_at, reverse=True)[:5]

        return {
            "total_tenders": total_tenders,
            "active_tenders": active_tenders,
            "analyzed_tenders": analyzed_tenders,
            "high_risk_tenders": high_risk_tenders,
            "suitable_tenders": suitable_tenders,
            "deadlines_this_week": len([t for t in tenders if t.submission_deadline]),
            "average_suitability_score": avg_score,
            "total_tender_value_cr": round(total_value_cr, 2),
            "tenders_by_status": status_counts,
            "tenders_by_risk": risk_counts,
            "recent_tenders": recent
        }

    @staticmethod
    def compare_tenders(db: Session, tender_ids: list[int]) -> dict:
        tenders = db.query(Tender).filter(Tender.id.in_(tender_ids)).all()
        results = []

        best_opp = None
        highest_risk = None
        lowest_fin = None
        best_match = None

        highest_score = -1.0
        max_cost = -1.0
        min_cost = float("inf")

        for t in tenders:
            latest_analysis = (
                db.query(TenderAnalysis)
                .filter(TenderAnalysis.tender_id == t.id)
                .order_by(TenderAnalysis.created_at.desc())
                .first()
            )

            score_obj = latest_analysis.suitability_score if latest_analysis else None
            match_obj = latest_analysis.company_match if latest_analysis else None

            results.append({
                "tender": t,
                "analysis": latest_analysis,
                "suitability_score": score_obj,
                "company_match": match_obj
            })

            score_val = t.suitability_score or (score_obj.get("overall_score") if score_obj else 0.0)
            if score_val > highest_score:
                highest_score = score_val
                best_opp = {"tender_id": t.id, "title": t.title, "reason": f"Highest suitability score ({score_val}/100)."}

            if t.risk_level in ["High", "high", "Critical"]:
                highest_risk = {"tender_id": t.id, "title": t.title, "reason": "High risk exposure flagged during analysis."}

            if t.project_cost_cr is not None and t.project_cost_cr < min_cost:
                min_cost = t.project_cost_cr
                lowest_fin = {"tender_id": t.id, "title": t.title, "value": f"₹{t.project_cost_cr} Cr"}

            if match_obj and match_obj.get("overall_status") == "MATCH":
                best_match = {"tender_id": t.id, "title": t.title, "match_status": "Full Match"}

        return {
            "tenders": results,
            "insights": {
                "best_opportunity": best_opp,
                "highest_risk": highest_risk,
                "lowest_financial_requirement": lowest_fin,
                "best_company_match": best_match
            }
        }
