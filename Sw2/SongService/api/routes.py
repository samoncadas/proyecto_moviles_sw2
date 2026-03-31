from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from models import Song, Author, AuthorSong

songs_bp = Blueprint('songs', __name__)
authors_bp = Blueprint('authors', __name__)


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
        'tone': song.tone,
        'id_user': song.id_user,
        'authors': [{'id': a.id, 'name': a.name} for a in song.authors],
    })

@songs_bp.route('/', methods = ['POST'])
@jwt_required()
def create_song():
    data = request.get_json()

    errors = {}
    if not data.get('name'):
        errors['name'] = 'Se requiere el nombre para completar el guardado'
    if not data.get('lyric'):
        errors['lyric'] = 'Se requiere la letra para completar el guardado'
    if not data.get('tone'):
        errors['tone'] = 'Se requiere la tonalidad para completar el guardado'
    
    if errors:
        return jsonify({'succes': False, 'errors': errors}), 422
    
    current_user_id = get_jwt_identity()

    song = Song(
        name = data['name'],
        lyric = data['lyric'],
        tone = data['tone'],
        id_user = current_user_id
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


@songs_bp.route('/<int:id>', methods = ['PUT'])
@jwt_required()
def update_song(id):
    song = Song.query.get_or_404(id)
    current_user_id = get_jwt_identity()

    if song.id_user != current_user_id:
        return jsonify({'succes': False, 'message': 'No tienes permiso para editar esta cancion'}), 403
    
    data = request.get_json()
    song.name = data.get('name', song.name)
    song.lyric = data.get('lyric', song.lyric)
    song.tone = data.get('tone', song.tone)

    if 'authors_ids' in data:
        song.authors.clear()
        for author_id in data['author_ids']:
            author = Author.query.get(author_id)

            if author:
                song.authors.append(author)
    
    db.session.commit()
    return jsonify({'succes': True, 'message': 'Cancion actualizada correctamente'}), 200

@songs_bp.route('/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_song(id):
    song = Song.query.get_or_404(id)
    current_user_id = get_jwt_identity()

    if song.id_user != current_user_id:
        return jsonify({'succes': False, 'message': 'No tienes permiso para eliminar esta cancion'}), 403
    
    db.session.delete(song)
    db.session.commit()
    return jsonify({'succes': True, 'message': 'Cancion eliminada correctamente'})

@authors_bp.route('/', methods=['GET'])
def get_authors():
    search = request.args.get('search', '')
    authors = Author.query.filter(Author.name.ilike(f'%{search}')).all()
    return jsonify([{'id': a.id, 'name': a.name} for a in authors])

@authors_bp.route('/', methods=['POST'])
@jwt_required()
def create_author():
    data = request.get_json()

    if not data.get('name'):
        return jsonify({'succes': False, 'errors': {'name': 'Se requiere el nombre para completar el guardado'}}), 422
    
    existing = Author.query.filter_by(name = data['name']).first()

    if existing:
        return jsonify({'succes': False, 'message': 'Este autor ya existe'}), 409
    
    author = Author(name = data['name'])
    db.session.add(author)
    db.session.commit()
    return jsonify({'succes': True, 'message': 'Autor creado correctamente', 'author': {'id': author.id, 'name': author.name}}), 201