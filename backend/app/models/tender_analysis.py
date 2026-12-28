from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.tender import Tender
    from app.models.tender_document import TenderDocument


class TenderAnalysis(Base):
    __tablename__ = "tender_analyses"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    # Analysis → Tender
    tender_id: Mapped[int] = mapped_column(
        ForeignKey(
            "tenders.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    # Analysis → Document
    #
    # When a TenderDocument is deleted,
    # its analyses will also be deleted.
    document_id: Mapped[int] = mapped_column(
        ForeignKey(
            "tender_documents.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    analysis_text: Mapped[dict] = mapped_column(
        JSON,
        nullable=False
    )

    model_used: Mapped[str | None] = mapped_column(
        String(100),
        default="qwen2.5:7b",
        nullable=True
    )

    overview: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    financial_details: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    dates: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    eligibility: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    technical_requirements: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    required_documents: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    company_match: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    suitability_score: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    risks: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    missing_information: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    bid_checklist: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    bid_decision: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    source_references: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    # Analysis → Tender
    tender: Mapped["Tender"] = relationship(
        "Tender"
    )

    # Analysis → Document
    document: Mapped["TenderDocument"] = relationship(
        "TenderDocument",
        back_populates="analyses"
    )