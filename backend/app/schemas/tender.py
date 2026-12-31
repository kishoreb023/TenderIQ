from datetime import datetime

from pydantic import BaseModel, ConfigDict
from app.schemas.company import CompanyResponse


class TenderCreate(BaseModel):
    company_id: int
    title: str
    description: str | None = None

    tender_number: str | None = None
    nit_number: str | None = None
    issuing_authority: str | None = None
    department: str | None = None
    tender_type: str | None = None
    tender_date: str | None = None
    project_location: str | None = None
    project_length_km: float | None = None
    project_cost_cr: float | None = None
    bid_amount: float | None = None
    emd_amount: str | None = None
    tender_fee: str | None = None
    performance_security: str | None = None
    submission_deadline: str | None = None

    bid_start_date: str | None = None
    bid_end_date: str | None = None
    bid_opening_date: str | None = None

    minimum_turnover: str | None = None
    minimum_experience: str | None = None
    tender_source_link: str | None = None
    source_url: str | None = None
    creation_source: str | None = "MANUAL"
    verification_status: str | None = "VERIFIED"
    status: str | None = "new"


class TenderResponse(BaseModel):
    id: int
    company_id: int
    title: str
    description: str | None = None
    status: str
    created_at: datetime

    tender_number: str | None = None
    nit_number: str | None = None
    issuing_authority: str | None = None
    department: str | None = None
    tender_type: str | None = None
    tender_date: str | None = None
    project_location: str | None = None
    project_length_km: float | None = None
    project_cost_cr: float | None = None
    bid_amount: float | None = None
    emd_amount: str | None = None
    tender_fee: str | None = None
    performance_security: str | None = None
    submission_deadline: str | None = None

    bid_start_date: str | None = None
    bid_end_date: str | None = None
    bid_opening_date: str | None = None

    minimum_turnover: str | None = None
    minimum_experience: str | None = None
    tender_source_link: str | None = None
    source_url: str | None = None
    creation_source: str | None = "MANUAL"
    verification_status: str | None = "VERIFIED"
    risk_level: str | None = None
    suitability_score: float | None = None

    company: CompanyResponse | None = None

    model_config = ConfigDict(from_attributes=True)


class TenderUpdate(BaseModel):
    company_id: int | None = None
    title: str | None = None
    description: str | None = None

    tender_number: str | None = None
    nit_number: str | None = None
    issuing_authority: str | None = None
    department: str | None = None
    tender_type: str | None = None
    tender_date: str | None = None
    project_location: str | None = None
    project_length_km: float | None = None
    project_cost_cr: float | None = None
    bid_amount: float | None = None
    emd_amount: str | None = None
    tender_fee: str | None = None
    performance_security: str | None = None
    submission_deadline: str | None = None

    bid_start_date: str | None = None
    bid_end_date: str | None = None
    bid_opening_date: str | None = None

    minimum_turnover: str | None = None
    minimum_experience: str | None = None
    tender_source_link: str | None = None
    source_url: str | None = None
    creation_source: str | None = None
    verification_status: str | None = None
    risk_level: str | None = None
    suitability_score: float | None = None
    status: str | None = None