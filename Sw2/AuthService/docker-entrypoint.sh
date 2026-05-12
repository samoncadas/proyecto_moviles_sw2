#!/bin/bash
set -e

echo "Generando APP_KEY..."
php artisan key:generate --force

echo "Corriendo migraciones..."
php artisan migrate --force

echo "Corriendo seeders..."
php artisan db:seed --force

echo "Iniciando servidor..."
php artisan serve --host=0.0.0.0 --port=8000