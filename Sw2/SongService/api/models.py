from extensions import db

class Author(db.Model):
    __tablename__ = 'authors'

    id = db.Column(db.Integer, primary_key = True)
    name = db.Column(db.String (150), nullable = False)
    songs = db.relationship('Song', secondary = 'author_song', back_populates = 'authors')
    client_id = db.Column(db.String(100), unique = True, nullable= True)

class Song(db.Model):
    __tablename__ = 'songs'

    id = db.Column(db.Integer, primary_key = True)
    name = db.Column(db.String(200), nullable = False)
    lyric = db.Column(db.Text, nullable = False)
    tone = db.Column(db.String(10), nullable = False)
    id_user = db.Column(db.Integer, nullable = False)
    created_at = db.Column(db.DateTime, server_default = db.func.now())
    sections = db.Column(db.JSON, nullable= False, default=list)
    client_id = db.Column(db.String(100), unique=True, nullable=True)
    authors = db.relationship('Author', secondary = 'author_song', back_populates = 'songs')


class AuthorSong(db.Model):
    __tablename__ = 'author_song'

    id_author = db.Column(db.Integer, db.ForeignKey('authors.id'), primary_key = True)
    id_song = db.Column(db.Integer, db.ForeignKey('songs.id'), primary_key = True)