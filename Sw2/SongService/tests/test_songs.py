import os
import sys

sys.path.insert(
    0,
    os.path.join(os.path.dirname(__file__), '..', 'api')
)

import pytest
from app import create_app
from extensions import db


@pytest.fixture
def client():
    app = create_app()
    app.config['TESTING'] = True

    with app.app_context():
        db.create_all()

        with app.test_client() as test_client:
            yield test_client

        db.session.remove()
        db.drop_all()


def test_listar_canciones_retorna_lista(client):
    response = client.get('/api/songs/')

    assert response.status_code == 200
    assert isinstance(response.get_json(), list)


def test_crear_cancion_exitosamente(client):
    response = client.post(
        '/api/songs/',
        json={
            'name': 'Canción de prueba',
            'lyric': '[C]Hola [G]mundo',
            'tone': 'C',
            'user_id': 1,
        },
        headers={'Authorization': 'test-token'},
    )

    assert response.status_code == 201
    assert response.get_json()['succes'] is True


def test_crear_cancion_sin_nombre_retorna_422(client):
    response = client.post(
        '/api/songs/',
        json={
            'lyric': '[C]Hola',
            'tone': 'C',
            'user_id': 1,
        },
        headers={'Authorization': 'test-token'},
    )

    assert response.status_code == 422
    assert 'name' in response.get_json()['errors']


def test_crear_autor_exitosamente(client):
    response = client.post(
        '/api/authors/',
        json={'name': 'Autor de prueba'},
        headers={'Authorization': 'test-token'},
    )

    assert response.status_code == 201
    assert response.get_json()['success'] is True


def test_crear_cancion_sin_token_retorna_401(client):
    response = client.post(
        '/api/songs/',
        json={
            'name': 'Canción de prueba',
            'lyric': '[C]Hola',
            'tone': 'C',
            'user_id': 1,
        },
    )

    assert response.status_code == 401

def test_anonymize_keeps_public_song_and_is_retryable(client):
    headers = {'Authorization': 'test-token'}
    created = client.post('/api/songs/', json={
        'user_id': 7, 'name': 'Ensayo', 'tone': 'C', 'lyric': 'Texto'
    }, headers=headers)
    song_id = created.get_json()['song']['id']
    for count in (1, 0):
        response = client.post('/api/songs/users/7/anonymize', headers=headers)
        assert response.get_json()['anonymized'] == count
    song = client.get(f'/api/songs/{song_id}').get_json()
    assert song['id_user'] == 0
    assert song['lyric'] == 'Texto'

def test_moderation_titles_returns_only_requested_songs(client):
    url = '/api/songs/internal/moderation/titles'
    headers = {'Authorization': 'test-token'}
    created = client.post('/api/songs/', json={
        'user_id': 7, 'name': 'Ensayo', 'tone': 'C', 'lyric': 'Texto'
    }, headers=headers)
    song_id = created.get_json()['song']['id']
    assert client.post(url, json={'ids': [song_id]}).status_code == 401
    response = client.post(url, json={'ids': [song_id]}, headers=headers)
    assert response.get_json() == {'titles': {str(song_id): 'Ensayo'}}
