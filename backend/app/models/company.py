from datetime import datetime

from sqlalchemy import DateTime, Integer, String, Text, Float, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class Company(Base):
    __tablename__ = "companies"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    industry: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    phone: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True
    )

    address: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    website: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    state: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    city: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True
    )

    annual_turnover: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    net_worth: Mapped[float | None] = mapped_column(
        Float,
        nullable=True
    )

    experience_years: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    certifications: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    licenses: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    technical_capabilities: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    equipment: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    past_projects: Mapped[list | None] = mapped_column(
        JSON,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
        nullable=False
    )

    tenders: Mapped[list["Tender"]] = relationship(
        "Tender",
        back_populates="company"
    )