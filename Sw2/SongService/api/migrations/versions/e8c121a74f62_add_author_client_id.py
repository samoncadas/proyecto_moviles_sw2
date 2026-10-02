"""Agregar identificador de cliente a autores para sincronización offline"""

from alembic import op
import sqlalchemy as sa


revision = 'e8c121a74f62'
down_revision = 'c94f20a81d37'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'authors',
        sa.Column('client_id', sa.String(length=100), nullable=True)
    )
    op.create_unique_constraint(
        'uq_authors_client_id',
        'authors',
        ['client_id']
    )


def downgrade():
    op.drop_constraint(
        'uq_authors_client_id',
        'authors',
        type_='unique'
    )
    op.drop_column('authors', 'client_id')