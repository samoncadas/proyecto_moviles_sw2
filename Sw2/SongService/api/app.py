from flask import Flask
from config import Config
from extensions import db, migrate, jwt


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
    with create_app().app_context():
        from flask_migrate import upgrade
        upgrade()
    app = create_app()
    app.run(debug = True, host='0.0.0.0', port = 5001)