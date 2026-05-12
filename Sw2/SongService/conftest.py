import os

os.environ.setdefault('DATABASE_URL', 'sqlite:///:memory:')
os.environ.setdefault('SERVICE_TOKEN', 'test-token')
os.environ.setdefault('JWT_SECRET_KEY', 'test-secret')
