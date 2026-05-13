#!/bin/bash
set -e

echo "DEBUG: mostrando estructura..."
ls -R /app

echo "Entrando a /app/api..."
cd /app/api || exit 1

echo "Contenido actual:"
ls

echo "Inicializando migraciones..."
if [ ! -d "migrations" ]; then
    echo "NO existe migrations"
    flask db init
else
    echo "SI existe migrations"
fi

echo "Aplicando migraciones..."
flask db upgrade || echo "falló upgrade"

echo "Iniciando servidor..."
python app.py