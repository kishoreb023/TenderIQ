"""add cascade delete for tender relationships

Revision ID: bd6ab98a8daf
Revises: 851e74516f9a
Create Date: 2026-08-21 19:43:13.131825

"""

from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = "bd6ab98a8daf"
down_revision: Union[str, Sequence[str], None] = "851e74516f9a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """
    Add ON DELETE CASCADE to tender-related foreign keys.
    """

    # ---------------------------------------------------------
    # tender_documents.tender_id -> tenders.id
    # ---------------------------------------------------------
    op.drop_constraint(
        "tender_documents_tender_id_fkey",
        "tender_documents",
        type_="foreignkey",
    )

    op.create_foreign_key(
        "tender_documents_tender_id_fkey",
        "tender_documents",
        "tenders",
        ["tender_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # ---------------------------------------------------------
    # tender_analyses.tender_id -> tenders.id
    # ---------------------------------------------------------
    op.drop_constraint(
        "tender_analyses_tender_id_fkey",
        "tender_analyses",
        type_="foreignkey",
    )

    op.create_foreign_key(
        "tender_analyses_tender_id_fkey",
        "tender_analyses",
        "tenders",
        ["tender_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # ---------------------------------------------------------
    # tender_analyses.document_id -> tender_documents.id
    # ---------------------------------------------------------
    op.drop_constraint(
        "tender_analyses_document_id_fkey",
        "tender_analyses",
        type_="foreignkey",
    )

    op.create_foreign_key(
        "tender_analyses_document_id_fkey",
        "tender_analyses",
        "tender_documents",
        ["document_id"],
        ["id"],
        ondelete="CASCADE",
    )


def downgrade() -> None:
    """
    Remove ON DELETE CASCADE from tender-related foreign keys.
    """

    # ---------------------------------------------------------
    # tender_analyses.document_id -> tender_documents.id
    # ---------------------------------------------------------
    op.drop_constraint(
        "tender_analyses_document_id_fkey",
        "tender_analyses",
        type_="foreignkey",
    )

    op.create_foreign_key(
        "tender_analyses_document_id_fkey",
        "tender_analyses",
        "tender_documents",
        ["document_id"],
        ["id"],
    )

    # ---------------------------------------------------------
    # tender_analyses.tender_id -> tenders.id
    # ---------------------------------------------------------
    op.drop_constraint(
        "tender_analyses_tender_id_fkey",
        "tender_analyses",
        type_="foreignkey",
    )

    op.create_foreign_key(
        "tender_analyses_tender_id_fkey",
        "tender_analyses",
        "tenders",
        ["tender_id"],
        ["id"],
    )

    # ---------------------------------------------------------
    # tender_documents.tender_id -> tenders.id
    # ---------------------------------------------------------
    op.drop_constraint(
        "tender_documents_tender_id_fkey",
        "tender_documents",
        type_="foreignkey",
    )

    op.create_foreign_key(
        "tender_documents_tender_id_fkey",
        "tender_documents",
        "tenders",
        ["tender_id"],
        ["id"],
    )