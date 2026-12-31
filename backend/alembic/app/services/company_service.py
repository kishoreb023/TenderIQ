from sqlalchemy.orm import Session

from app.repositories.company_repository import CompanyRepository
from app.schemas.company import CompanyCreate, CompanyUpdate


class CompanyService:

    @staticmethod
    def create_company(
        db: Session,
        company_data: CompanyCreate
    ):
        name_clean = company_data.name.strip().lower()
        all_companies = CompanyRepository.get_all(db)
        
        # Check if an exact name match exists that is a completely blank shell profile
        blank_match = None
        for comp in all_companies:
            if comp.name and comp.name.strip().lower() == name_clean:
                if comp.annual_turnover is None and comp.experience_years is None and not comp.state:
                    blank_match = comp
                    break

        # If a blank shell profile exists and incoming data contains capability details, populate it
        has_new_details = (
            company_data.annual_turnover is not None or
            company_data.experience_years is not None or
            company_data.state is not None
        )
        if blank_match and has_new_details:
            from app.schemas.company import CompanyUpdate
            update_data = CompanyUpdate(**company_data.model_dump())
            return CompanyRepository.update(db, blank_match, update_data)

        return CompanyRepository.create(db, company_data)


    @staticmethod
    def get_companies(db: Session):
        return CompanyRepository.get_all(db)

    @staticmethod
    def get_company(
        db: Session,
        company_id: int
    ):
        return CompanyRepository.get_by_id(db, company_id)

    @staticmethod
    def update_company(
        db: Session,
        company_id: int,
        company_data: CompanyUpdate
    ):
        company = CompanyRepository.get_by_id(
            db,
            company_id
        )

        if company is None:
            raise ValueError("Company not found")

        return CompanyRepository.update(
            db,
            company,
            company_data
        )

    @staticmethod
    def delete_company(
        db: Session,
        company_id: int
    ):
        company = CompanyRepository.get_by_id(
            db,
            company_id
        )

        if company is None:
            raise ValueError("Company not found")

        if CompanyRepository.has_tenders(
            db,
            company_id
        ):
            raise ValueError(
                "Company cannot be deleted because it has associated tenders"
            )

        CompanyRepository.delete(
            db,
            company
        )

        return {
            "message": "Company deleted successfully"
        }