"""arena_stories: the Topical Jokes Arena

A story is a headline (with an optional link) and the attempts and notes written under it, kept
as one JSON list whose order is the ranking. Attempts are not jokes.

Revision ID: 0051
Revises: 0050
Create Date: 2026-12-07 00:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0051"
down_revision: str | Sequence[str] | None = "0050"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "arena_stories",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("headline", sa.String(300), nullable=False),
        sa.Column("link", sa.String(1000), nullable=False, server_default=""),
        sa.Column("items", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_arena_stories_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_arena_stories")),
    )
    op.create_index(op.f("ix_arena_stories_user_id"), "arena_stories", ["user_id"])
    op.create_index(op.f("ix_arena_stories_deleted_at"), "arena_stories", ["deleted_at"])


def downgrade() -> None:
    op.drop_table("arena_stories")
