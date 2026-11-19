from flask import Blueprint, request, jsonify
from extensions import db
from models import Song, Author, AuthorSong
from functools import wraps

songs_bp = Blueprint('songs', __name__)
authors_bp = Blueprint('authors', __name__)


import os
TOKEN_SECRETO = os.getenv("SERVICE_TOKEN")

def require_token(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.headers.get("Authorization")

        if token != f"{TOKEN_SECRETO}":
            return jsonify({"error": "No autorizado"}), 401

        return f(*args, **kwargs)
    return decorated


@songs_bp.route('/', methods=['GET'])
def get_songs():
    search = request.args.get('search', '')
    query = Song.query

    if search:
        query = query.filter(
            Song.name.ilike(f'%{search}%')
        )
    
    songs = query.all()
    return jsonify([{
        'id': s.id,
        'name': s.name,
        'tone': s.tone,
        'id_user': s.id_user,
        'authors': [{'id': a.id, 'name': a.name} for a in s.authors],
    } for s in songs])

@songs_bp.route('/<int:id>', methods = ['GET'])
def get_song(id):
    song = Song.query.get_or_404(id)
    return jsonify({
        'id': song.id,
        'name': song.name,
        'lyric': song.lyric,
        'sections': song.sections or [],
        'tone': song.tone,
        'id_user': song.id_user,
        'authors': [{'id': a.id, 'name': a.name} for a in song.authors],
    })

@songs_bp.route('/internal/moderation/titles', methods=['POST'])
@require_token
def moderation_song_titles():
    ids = (request.get_json(silent=True) or {}).get('ids')
    if not isinstance(ids, list) or any(type(i) is not int or i <= 0 for i in ids):
        return jsonify({'message': 'Identificadores inválidos'}), 422
    rows = Song.query.with_entities(Song.id, Song.name).filter(Song.id.in_(ids)).all()
    return jsonify({'titles': {song_id: name for song_id, name in rows}})


@songs_bp.route('/internal/moderation/<int:id>', methods=['DELETE'])
@require_token
def remove_reported_song(id):
    song = Song.query.get_or_404(id)

    try:
        db.session.delete(song)
        db.session.commit()
        return jsonify({
            'success': True,
            'message': 'Canción retirada por moderación.',
        })
    except Exception:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': 'No se pudo retirar la canción.',
        }), 500

@songs_bp.route('/', methods = ['POST'])
@require_token
def create_song():
    data = request.get_json()

    sections = data.get('sections', [])

    if not isinstance(sections, list):
        return jsonify({
            'succes': False,
            'errors': {'sections': 'Las secciones deber ser una lista'}
        }), 422

    if not data.get('lyric') and not sections:
        return jsonify({
            'succes': False,
            'errors': {'sections': 'La cancion debe tener al menos una sección'}
        }),  422
    
    errors = {}
    if not data.get('name'):
        errors['name'] = 'Se requiere el nombre para completar el guardado'
    if not data.get('tone'):
        errors['tone'] = 'Se requiere la tonalidad para completar el guardado'
    
    if errors:
        return jsonify({'succes': False, 'errors': errors}), 422
    
    current_user_id = data.get('user_id')
    client_id = data.get('client_id')

    if client_id:
        existing_song = Song.query.filter_by(client_id=client_id).first()

        if existing_song:
            if existing_song.id_user != current_user_id:
                return jsonify({
                    'succes': False,
                    'message': 'El identificador de cliente ya está en uso'
                }), 409

            return jsonify({
                'succes': True,
                'message': 'La canción ya estaba sincronizada',
                'song': {
                    'id': existing_song.id,
                    'name': existing_song.name,
                    'tone': existing_song.tone,
                }
            }), 200

    song = Song(
        name=data['name'],
        lyric=data.get('lyric', ''),
        sections=sections,
        tone=data['tone'],
        id_user=current_user_id,
        client_id=client_id,
    )

    db.session.add(song)
    db.session.flush()

    author_ids = data.get('author_ids', [])

    for author_id in author_ids:
        author = Author.query.get(author_id)
        if author:
            song.authors.append(author)

    db.session.commit()
    return jsonify({
        'succes': True,
        'message': 'Cancion creada correctamente',
        'song':{
            'id': song.id,
            'name': song.name,
            'tone': song.tone
        }
    }), 201

@songs_bp.route('/users/<int:user_id>/anonymize', methods=['POST'])
@require_token
def anonymize_user_songs(user_id):
    if user_id <= 0:
        return jsonify({'success': False}), 422
    try:
        # Account IDs start at one. Zero denotes a publication without an account.
        count = Song.query.filter_by(id_user=user_id).update(
            {Song.id_user: 0, Song.client_id: None}, synchronize_session=False
        )
        db.session.commit()
        return jsonify({'success': True, 'anonymized': count})
    except Exception:
        db.session.rollback()
        return jsonify({'success': False, 'message': 'Error al desvincular las canciones'}), 500

@songs_bp.route('/users/<int:user_id>/delete', methods=['DELETE'])
@require_token
def delete_user_songs(user_id):
    try:
        songs = Song.query.filter_by(id_user=user_id).all()
        deleted_count = len(songs)

        for song in songs:
            song.authors.clear()
            db.session.delete(song)

        db.session.commit()

        return jsonify({
            'success': True,
            'deleted': deleted_count,
        })
    except Exception:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': 'No se pudieron borrar las canciones de la cuenta.',
        }), 500

@songs_bp.route('/<int:id>', methods = ['PUT'])
@require_token
def update_song(id):
    song = Song.query.get_or_404(id)
    current_user_id = request.json.get('user_id')

    if song.id_user != current_user_id:
        return jsonify({'succes': False, 'message': 'No tienes permiso para editar esta cancion'}), 403
    
    data = request.get_json()
    song.name = data.get('name', song.name)
    song.lyric = data.get('lyric', song.lyric)
    if 'sections' in data:
        if not isinstance(data['sections'], list):
            return jsonify({
                'succes': False,
                'errors': {'sections': 'Las secciones deber ser una lista'}
            }), 422
        song.sections = data['sections']
    song.tone = data.get('tone', song.tone)

    if 'author_ids' in data:
        song.authors.clear()
        for author_id in data['author_ids']:
            author = Author.query.get(author_id)

            if author:
                song.authors.append(author)
    
    db.session.commit()
    return jsonify({'succes': True, 'message': 'Cancion actualizada correctamente'}), 200

@songs_bp.route('/<int:id>', methods=['DELETE'])
@require_token
def delete_song(id):
    song = Song.query.get_or_404(id)
    current_user_id = request.args.get('user_id', type=int)

    if song.id_user != current_user_id:
        return jsonify({'succes': False, 'message': 'No tienes permiso para eliminar esta cancion'}), 403
    
    db.session.delete(song)
    db.session.commit()
    return jsonify({'succes': True, 'message': 'Cancion eliminada correctamente'})

@authors_bp.route('/', methods=['GET'])
def get_authors():
    search = request.args.get('search', '')
    authors = Author.query.filter(Author.name.ilike(f'%{search}%')).all()
    return jsonify([{'id': a.id, 'name': a.name} for a in authors])

@authors_bp.route('/', methods=['POST'])
@require_token
def create_author():
    data = request.get_json() or {}
    name = (data.get('name') or '').strip()
    client_id = data.get('client_id')

    if not name:
        return jsonify({
            'success': False,
            'errors': {
                'name': 'Se requiere el nombre para completar el guardado'
            }
        }), 422

    author_by_client = None
    if client_id:
        author_by_client = Author.query.filter_by(
            client_id=client_id
        ).first()

    if author_by_client:
        return jsonify({
            'success': True,
            'message': 'El autor ya estaba sincronizado',
            'author':{
                'id': author_by_client.id,
                'name': author_by_client.name
            }
        }), 200
    
    existing = Author.query.filter_by(name = name).first()

    if existing:
        return jsonify({
            'success': True,
            'message': 'El autor ya existe',
            'author':{
                'id': existing.id,
                'name': existing.name
            },
        }), 200
    
    author = Author(name = name, client_id = client_id)
    db.session.add(author)
    db.session.commit()
    return jsonify({
        'success': True,
          'message': 'Autor creado correctamente',
            'author': {
                'id': author.id,
                'name': author.name
            },
        }), 201
