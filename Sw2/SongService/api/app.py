from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from config import Config

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)

    from routes import songs_bp, authors_bp
    app.register_blueprint(songs_bp, url_prefix='/api/songs')
    app.register_blueprint(authors_bp, url_prefix='/api/authors')

    return app


if __name__ == '__main__':
    app = create_app()
    app.run(debug = True, port = 5001)