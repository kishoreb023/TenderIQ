from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.tender import Tender
    from app.models.tender_analysis import TenderAnalysis


class TenderDocument(Base):
    __tablename__ = "tender_documents"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    # Tender → Document
    tender_id: Mapped[int] = mapped_column(
        ForeignKey(
            "tenders.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    file_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    file_path: Mapped[str] = mapped_column(
        String(500),
        nullable=False
    )

    file_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )

    extracted_text: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    extraction_status: Mapped[str | None] = mapped_column(
        String(50),
        default="text_extracted",
        nullable=True
    )

    page_count: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    extracted_pages: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    # Document → Tender
    tender: Mapped["Tender"] = relationship(
        "Tender",
        back_populates="documents"
    )

    # Document → Analyses
    #
    # When a document is deleted, all its analyses
    # will also be deleted by SQLAlchemy.
    analyses: Mapped[list["TenderAnalysis"]] = relationship(
        "TenderAnalysis",
        back_populates="document",
        cascade="all, delete-orphan"
    )