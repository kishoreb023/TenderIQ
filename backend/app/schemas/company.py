from datetime import datetime
from pydantic import BaseModel, ConfigDict


class CompanyBase(BaseModel):
    name: str
    industry: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    website: str | None = None
    description: str | None = None
    state: str | None = None
    city: str | None = None
    annual_turnover: float | None = None
    net_worth: float | None = None
    experience_years: int | None = None
    certifications: list[str] | None = None
    licenses: list[str] | None = None
    technical_capabilities: list[str] | None = None
    equipment: list[str] | None = None
    past_projects: list[str] | None = None


class CompanyCreate(CompanyBase):
    pass


class CompanyUpdate(BaseModel):
    name: str | None = None
    industry: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    website: str | None = None
    description: str | None = None
    state: str | None = None
    city: str | None = None
    annual_turnover: float | None = None
    net_worth: float | None = None
    experience_years: int | None = None
    certifications: list[str] | None = None
    licenses: list[str] | None = None
    technical_capabilities: list[str] | None = None
    equipment: list[str] | None = None
    past_projects: list[str] | None = None


class CompanyResponse(CompanyBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)