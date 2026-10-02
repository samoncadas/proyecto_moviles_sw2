"""Agregar secciones a canciones
Revision ID: b7d31b6e5c2a
Revises: 93a929b18831
Create Date: 2026-09-25
"""

from alembic import op
import sqlalchemy as sa

revision = 'b7d31b6e5c2a'
down_revision = '93a929b18831'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column(
        'songs',
        sa.Column(
            'sections',
            sa.JSON(),
            nullable=False,
            server_default=sa.text("'[]'::json")
        )
    )

def downgrade():
    op.drop_column('songs', 'sections')