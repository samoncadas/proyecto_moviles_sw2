#!/bin/bash
set -e

cd /app/api

echo "Aplicando migraciones..."
flask db upgrade

echo "Iniciando servidor..."
exec python app.py
