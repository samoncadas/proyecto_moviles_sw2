"""Agregar identificador de cliente para sincronización offline"""

from alembic import op
import sqlalchemy as sa


revision = 'c94f20a81d37'
down_revision = 'b7d31b6e5c2a'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        'songs',
        sa.Column('client_id', sa.String(length=100), nullable=True)
    )
    op.create_unique_constraint(
        'uq_songs_client_id',
        'songs',
        ['client_id']
    )


def downgrade():
    op.drop_constraint('uq_songs_client_id', 'songs', type_='unique')
    op.drop_column('songs', 'client_id')