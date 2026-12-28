from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class FactStatus(str, Enum):
    IDENTIFIED = "IDENTIFIED"
    PARTIAL = "PARTIAL"
    NOT_IDENTIFIED = "NOT_IDENTIFIED"
    NOT_APPLICABLE = "NOT_APPLICABLE"
    EXTRACTION_FAILED = "EXTRACTION_FAILED"
    REQUIRES_HUMAN_REVIEW = "REQUIRES_HUMAN_REVIEW"


class ExtractionMethod(str, Enum):
    RULE = "RULE"
    TABLE = "TABLE"
    LLM_INTERPRETATION = "LLM_INTERPRETATION"
    AI_CANDIDATE = "AI_CANDIDATE"
    SYSTEM_CALCULATION = "SYSTEM_CALCULATION"
    USER_INPUT = "USER_INPUT"


class CanonicalTenderFact(BaseModel):
    field_name: str
    value: Optional[str] = None
    normalized_value: Optional[Any] = None
    source_page: Optional[int] = None
    evidence: Optional[str] = None
    method: ExtractionMethod = ExtractionMethod.RULE
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    status: FactStatus = FactStatus.NOT_IDENTIFIED

    def to_dict(self) -> Dict[str, Any]:
        return {
            "field_name": self.field_name,
            "value": self.value,
            "normalized_value": self.normalized_value,
            "source_page": self.source_page,
            "evidence": self.evidence,
            "method": self.method.value if isinstance(self.method, Enum) else self.method,
            "confidence": round(self.confidence, 2),
            "status": self.status.value if isinstance(self.status, Enum) else self.status,
        }


class CanonicalTenderStore(BaseModel):
    tender_number: CanonicalTenderFact
    nit_number: CanonicalTenderFact
    title: CanonicalTenderFact
    issuing_authority: CanonicalTenderFact
    department: CanonicalTenderFact
    project_location: CanonicalTenderFact
    estimated_cost: CanonicalTenderFact
    estimated_cost_cr: CanonicalTenderFact
    bid_amount: CanonicalTenderFact  # NOT_APPLICABLE / USER_INPUT_REQUIRED
    emd_amount: CanonicalTenderFact
    tender_fee: CanonicalTenderFact
    performance_security: CanonicalTenderFact
    submission_deadline: CanonicalTenderFact
    bid_start_date: CanonicalTenderFact
    bid_end_date: CanonicalTenderFact
    bid_opening_date: CanonicalTenderFact
    technical_bid_opening_date: CanonicalTenderFact
    minimum_turnover: CanonicalTenderFact
    minimum_experience: CanonicalTenderFact
    project_duration: CanonicalTenderFact
    completion_period: CanonicalTenderFact
    scope_of_work: CanonicalTenderFact
    technical_requirements: CanonicalTenderFact
    required_documents: CanonicalTenderFact
    payment_terms: CanonicalTenderFact
    liquidated_damages: CanonicalTenderFact
    defect_liability_period: CanonicalTenderFact
    sources: Dict[str, Any] = Field(default_factory=dict)

    def get_fact(self, field_name: str) -> Optional[CanonicalTenderFact]:
        return getattr(self, field_name, None)

    def to_dict(self) -> Dict[str, Any]:
        result = {}
        for field, fact in self.__dict__.items():
            if isinstance(fact, CanonicalTenderFact):
                result[field] = fact.to_dict()
            else:
                result[field] = fact
        return result
