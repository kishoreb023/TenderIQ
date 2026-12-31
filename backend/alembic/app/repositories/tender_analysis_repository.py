from sqlalchemy.orm import Session

from app.models.tender_analysis import TenderAnalysis


class TenderAnalysisRepository:

    @staticmethod
    def create(
        db: Session,
        tender_id: int,
        document_id: int,
        analysis_text: str
    ) -> TenderAnalysis:

        analysis = TenderAnalysis(
            tender_id=tender_id,
            document_id=document_id,
            analysis_text=analysis_text
        )

        db.add(analysis)
        db.commit()
        db.refresh(analysis)

        return analysis

    @staticmethod
    def get_by_document_id(
        db: Session,
        document_id: int
    ) -> TenderAnalysis | None:

        return db.query(TenderAnalysis).filter(
            TenderAnalysis.document_id == document_id
        ).order_by(
            TenderAnalysis.created_at.desc()
        ).first()