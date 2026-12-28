from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.models.tender import Tender
from app.schemas.tender import TenderCreate, TenderUpdate


class TenderRepository:

    @staticmethod
    def create(
        db: Session,
        tender_data: TenderCreate
    ) -> Tender:

        tender = Tender(
            company_id=tender_data.company_id,
            title=tender_data.title,
            description=tender_data.description,
            tender_number=tender_data.tender_number,
            nit_number=tender_data.nit_number,
            issuing_authority=tender_data.issuing_authority,
            department=tender_data.department,
            tender_type=tender_data.tender_type,
            tender_date=tender_data.tender_date,
            project_location=tender_data.project_location,
            project_length_km=tender_data.project_length_km,
            project_cost_cr=tender_data.project_cost_cr,
            bid_amount=tender_data.bid_amount,
            emd_amount=tender_data.emd_amount,
            tender_fee=tender_data.tender_fee,
            performance_security=tender_data.performance_security,
            submission_deadline=tender_data.submission_deadline,
            bid_start_date=tender_data.bid_start_date,
            bid_end_date=tender_data.bid_end_date,
            bid_opening_date=tender_data.bid_opening_date,
            minimum_turnover=tender_data.minimum_turnover,
            minimum_experience=tender_data.minimum_experience,
            tender_source_link=tender_data.tender_source_link,
            source_url=tender_data.source_url or tender_data.tender_source_link,
            creation_source=tender_data.creation_source or "MANUAL",
            verification_status=tender_data.verification_status or "VERIFIED",
            status=tender_data.status or "new",
        )

        db.add(tender)
        db.commit()
        db.refresh(tender)

        return tender

    @staticmethod
    def get_all(
        db: Session,
        company_id: int | None = None,
        status: str | None = None,
        search: str | None = None,
        risk_level: str | None = None,
        min_value: float | None = None,
        max_value: float | None = None,
        min_suitability: float | None = None,
        sort_by: str | None = "newest"
    ) -> list[Tender]:

        query = db.query(Tender)

        if company_id is not None:
            query = query.filter(Tender.company_id == company_id)

        if status is not None:
            query = query.filter(Tender.status == status)

        if risk_level is not None:
            query = query.filter(Tender.risk_level.ilike(risk_level))

        if search is not None and search.strip():
            term = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Tender.title.ilike(term),
                    Tender.tender_number.ilike(term),
                    Tender.project_location.ilike(term),
                    Tender.issuing_authority.ilike(term)
                )
            )

        if min_value is not None:
            query = query.filter(Tender.project_cost_cr >= min_value)

        if max_value is not None:
            query = query.filter(Tender.project_cost_cr <= max_value)

        if min_suitability is not None:
            query = query.filter(Tender.suitability_score >= min_suitability)

        # Sorting logic
        if sort_by == "oldest":
            query = query.order_by(Tender.created_at.asc())
        elif sort_by == "highest_value":
            query = query.order_by(Tender.project_cost_cr.desc().nullslast())
        elif sort_by == "lowest_value":
            query = query.order_by(Tender.project_cost_cr.asc().nullslast())
        elif sort_by == "highest_suitability":
            query = query.order_by(Tender.suitability_score.desc().nullslast())
        elif sort_by == "lowest_risk":
            query = query.order_by(Tender.risk_level.asc().nullslast())
        else:
            query = query.order_by(Tender.created_at.desc())

        return query.all()

    @staticmethod
    def get_by_id(
        db: Session,
        tender_id: int
    ) -> Tender | None:

        return db.query(Tender).filter(
            Tender.id == tender_id
        ).first()

    @staticmethod
    def update(
        db: Session,
        tender: Tender,
        tender_data: TenderUpdate
    ) -> Tender:

        for field, value in tender_data.model_dump(exclude_unset=True).items():
            setattr(tender, field, value)

        db.commit()
        db.refresh(tender)

        return tender

    @staticmethod
    def update_extracted_information(
        db: Session,
        tender: Tender,
        information: dict
    ) -> Tender:

        if information.get("tender_number"):
            tender.tender_number = information["tender_number"]
        if information.get("nit_number"):
            tender.nit_number = information["nit_number"]
        if information.get("issuing_authority"):
            tender.issuing_authority = information["issuing_authority"]
        if information.get("department"):
            tender.department = information["department"]
        if information.get("tender_type"):
            tender.tender_type = information["tender_type"]
        if information.get("tender_date"):
            tender.tender_date = information["tender_date"]
        if information.get("project_location"):
            tender.project_location = information["project_location"]
        if information.get("project_length_km") is not None:
            tender.project_length_km = information["project_length_km"]
        if information.get("project_cost_cr") is not None:
            tender.project_cost_cr = information["project_cost_cr"]
        if information.get("emd_amount"):
            tender.emd_amount = information["emd_amount"]
        if information.get("tender_fee"):
            tender.tender_fee = information["tender_fee"]
        if information.get("performance_security"):
            tender.performance_security = information["performance_security"]
        if information.get("submission_deadline"):
            tender.submission_deadline = information["submission_deadline"]
        if information.get("bid_start_date"):
            tender.bid_start_date = information["bid_start_date"]
        if information.get("bid_end_date"):
            tender.bid_end_date = information["bid_end_date"]
        if information.get("bid_opening_date"):
            tender.bid_opening_date = information["bid_opening_date"]
        if information.get("minimum_turnover"):
            tender.minimum_turnover = information["minimum_turnover"]
        if information.get("minimum_experience"):
            tender.minimum_experience = information["minimum_experience"]
        if information.get("tender_source_link") or information.get("source_url"):
            link = information.get("tender_source_link") or information.get("source_url")
            tender.tender_source_link = link
            tender.source_url = link

        db.commit()
        db.refresh(tender)

        return tender

    @staticmethod
    def delete(
        db: Session,
        tender: Tender
    ):
        db.delete(tender)
        db.commit()