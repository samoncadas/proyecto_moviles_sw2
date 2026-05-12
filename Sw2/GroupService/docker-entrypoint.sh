#!/bin/bash
set -e

echo "Corriendo migraciones..."
python manage.py migrate

echo "Creando permisos iniciales..."
python manage.py shell -c "
from api.models import Permission
Permission.objects.get_or_create(name='admin')
Permission.objects.get_or_create(name='editor')
Permission.objects.get_or_create(name='reader')
"

echo "Iniciando servidor..."
python manage.py runserver 0.0.0.0:8001