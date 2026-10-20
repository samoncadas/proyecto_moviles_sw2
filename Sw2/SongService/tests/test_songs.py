import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'api'))

import pytest
from app import create_app
from extensions import db as _db

TOKEN = 'test-token'


@pytest.fixture(scope='module')
def app():
    application = create_app()
    application.config['TESTING'] = True
    application.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
    with application.app_context():
        _db.create_all()
        yield application
        _db.drop_all()


@pytest.fixture(scope='module')
def client(app):
    return app.test_client()


# Test 1
def test_get_songs_retorna_lista(client):
    response = client.get('/api/songs/')
    assert response.status_code == 200
    assert isinstance(response.get_json(), list)


# Test 2
def test_crear_cancion_exitosamente(client):
    response = client.post('/api/songs/', json={
        'name': 'Canción de Prueba',
        'lyric': '[C]Hola [G]Mundo',
        'tone': 'C',
        'user_id': 1
    }, headers={'Authorization': TOKEN})
    assert response.status_code == 201
    data = response.get_json()
    assert data['succes'] is True


# Test 3
def test_crear_cancion_sin_nombre_retorna_422(client):
    response = client.post('/api/songs/', json={
        'lyric': '[C]Hola',
        'tone': 'C',
        'user_id': 1
    }, headers={'Authorization': TOKEN})
    assert response.status_code == 422
    data = response.get_json()
    assert 'name' in data['errors']


# Test 4
def test_crear_autor_exitosamente(client):
    response = client.post('/api/authors/', json={
        'name': 'Autor de Prueba'
    }, headers={'Authorization': TOKEN})
    assert response.status_code == 201
    data = response.get_json()
    assert data['success'] is True
