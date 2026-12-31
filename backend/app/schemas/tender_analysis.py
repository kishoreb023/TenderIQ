from datetime import datetime
from pydantic import BaseModel, ConfigDict


class TenderAnalysisResponse(BaseModel):
    id: int
    tender_id: int
    document_id: int
    analysis_text: dict
    model_used: str | None = "qwen2.5:7b"
    overview: dict | None = None
    financial_details: dict | None = None
    dates: dict | None = None
    eligibility: dict | None = None
    technical_requirements: dict | None = None
    required_documents: list[str] | list[dict] | None = None
    company_match: dict | None = None
    suitability_score: dict | None = None
    risks: list[dict] | None = None
    missing_information: list[str] | None = None
    bid_checklist: list[dict] | list[str] | None = None
    bid_decision: dict | None = None
    source_references: dict | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)