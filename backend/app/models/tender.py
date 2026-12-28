from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, Float
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.company import Company
    from app.models.tender_document import TenderDocument
    from app.models.tender_analysis import TenderAnalysis


class Tender(Base):
    __tablename__ = "tenders"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    company_id: Mapped[int] = mapped_column(
        ForeignKey("companies.id"),
        nullable=False,
        index=True
    )

    title: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(50),
        default="new",
        nullable=False
    )

    tender_number: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    nit_number: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    issuing_authority: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    department: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    tender_type: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    tender_date: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True
    )

    project_location: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    project_length_km: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    project_cost_cr: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    bid_amount: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    emd_amount: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    tender_fee: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    performance_security: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    submission_deadline: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    bid_start_date: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True
    )

    bid_end_date: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True
    )

    bid_opening_date: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True
    )

    minimum_turnover: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    minimum_experience: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    risk_level: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True
    )

    suitability_score: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    tender_source_link: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True
    )

    source_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True
    )

    creation_source: Mapped[str | None] = mapped_column(
        String(50),
        default="MANUAL",
        nullable=True
    )

    verification_status: Mapped[str | None] = mapped_column(
        String(100),
        default="VERIFIED",
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    # Company relationship
    company: Mapped["Company"] = relationship(
        "Company",
        back_populates="tenders"
    )

    # Tender → Documents
    # Deleting a Tender deletes all its Documents.
    documents: Mapped[list["TenderDocument"]] = relationship(
        "TenderDocument",
        back_populates="tender",
        cascade="all, delete-orphan"
    )

    # Tender → Analyses
    # Deleting a Tender deletes all its Analyses.
    analyses: Mapped[list["TenderAnalysis"]] = relationship(
        "TenderAnalysis",
        back_populates="tender",
        cascade="all, delete-orphan"
    )