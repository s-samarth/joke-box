"""noticings, and the log of what changed on each

A noticing is the raw thing noticed, before an observation: an optional title, the words, any
number of joke topics (as an id list, or none), a star, and links to what came from it.
`noticing_log` keeps one entry per sitting of changes, like a commit log.

Revision ID: 0050
Revises: 0049
Create Date: 2026-12-04 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.schema import SchemaItem

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0050"
down_revision: str | Sequence[str] | None = "0049"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def owned(table: str) -> list[SchemaItem]:
    """The columns and keys every user-owned table has."""
    return [
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name=op.f(f"fk_{table}_user_id_users"), ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f(f"pk_{table}")),
    ]


def upgrade() -> None:
    op.create_table(
        "noticings",
        *owned("noticings"),
        sa.Column("title", sa.String(200), nullable=False, server_default=""),
        sa.Column("body", sa.Text(), nullable=False, server_default=""),
        sa.Column("topic_ids", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("starred", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("observation_ids", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("premise_ids", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("joke_ids", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index(op.f("ix_noticings_user_id"), "noticings", ["user_id"])
    op.create_index(op.f("ix_noticings_deleted_at"), "noticings", ["deleted_at"])
    op.create_table(
        "noticing_log",
        *owned("noticing_log"),
        sa.Column("noticing_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("title", sa.String(200), nullable=False, server_default=""),
        sa.Column("body", sa.Text(), nullable=False, server_default=""),
        sa.ForeignKeyConstraint(
            ["noticing_id"],
            ["noticings.id"],
            name=op.f("fk_noticing_log_noticing_id_noticings"),
            ondelete="CASCADE",
        ),
    )
    op.create_index(op.f("ix_noticing_log_user_id"), "noticing_log", ["user_id"])
    op.create_index(op.f("ix_noticing_log_noticing_id"), "noticing_log", ["noticing_id"])


def downgrade() -> None:
    op.drop_table("noticing_log")
    op.drop_table("noticings")
