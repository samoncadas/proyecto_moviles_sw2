#!/bin/bash
set -e

echo "Creando archivo .env..."
cat > /var/www/html/.env << EOF
APP_NAME=Encore-AuthService
APP_KEY=${APP_KEY}
APP_ENV=production
APP_DEBUG=false
APP_URL=http://localhost:8000

DB_CONNECTION=mysql
DB_HOST=${DB_HOST}
DB_PORT=${DB_PORT}
DB_DATABASE=${DB_DATABASE}
DB_USERNAME=${DB_USERNAME}
DB_PASSWORD=${DB_PASSWORD}

JWT_SECRET=${JWT_SECRET}
JWT_TTL=60

SERVICE_TOKEN=${SERVICE_TOKEN}

SONG_SERVICE_URL=${SONG_SERVICE_URL}
GROUP_SERVICE_URL=${GROUP_SERVICE_URL}
COLLECTION_SERVICE_URL=${COLLECTION_SERVICE_URL}

MAIL_MAILER=smtp
MAIL_HOST=${MAIL_HOST}
MAIL_PORT=${MAIL_PORT}
MAIL_USERNAME=${MAIL_USERNAME}
MAIL_PASSWORD=${MAIL_PASSWORD}
MAIL_FROM_ADDRESS=${MAIL_FROM_ADDRESS}
MAIL_FROM_NAME=Encore
EOF

echo "Corriendo migraciones..."
php artisan migrate --force

echo "Corriendo seeders..."
php artisan db:seed --force

echo "Iniciando servidor..."
php artisan schedule:work &
php artisan serve --host=0.0.0.0 --port=8000 &
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
wait -n