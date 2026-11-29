# proyecto_moviles_sw2
# 1054861125

# Documentacion
https://docs.google.com/document/d/1f1GTLiFA8f7Q9IolkKEN0d4_e2HDGfBtaq4TKsknc-Q/edit?tab=t.0
# Requisitos previos
1. PHP >= 8.1 Y Composer
2. Python 3.11 o 3.12 y pip (CI usa 3.12)
3. Node.js 22 y npm
4. MySQL
5. PostgreSQL
6. MongoDB

# AuthService(Laravel 10)
1. composer install
2. cp .env.example .env
3. Editar el .env con sus credenciales de MYSQL
    DB_DATABASE
    DB_USERNAME
    DB_PASSWORD
4. php artisan key:generate
5. php artisan jwt:secret
6. crear base de datos en MYSQL
7. php artisan migrate
8. php artisan db:seed
9. php artisan serve --port=8000

# SongService(Flask)
Desde `Sw2/SongService`:

1. python -m venv venv
2. source venv/Scripts/activate --> (En windows) // source venv/bin/activate --> (En Linux )
3. pip install -r requirements.txt
4. cp .env.example .env
5. Editar credenciales de PostgreSQl
    DATABASE_URL
    SERVICE_TOKEN
6. Crear la base de datos en PostgreSQL con comando (psql -U postgres -c "CREATE DATABASE songs_db;") o manualmente (name --> songs_db)
7. `cd api`
8. `python -m flask --app app db upgrade`
9. `python app.py`

# GroupService(Django)
Desde `Sw2/GroupService/mi_api`:

1. python -m venv venv
2. source venv/Scripts/activate --> (En windows) // source venv/bin/activate --> (En Linux )
3. pip install -r requirements.txt
4. cp .env.example .env
5. Editar credenciales de PostgreSQl
    DATABASE_URL
    SERVICE_TOKEN
6. Crear la base de datos en PostgreSQL con comando (psql -U postgres -c "CREATE DATABASE groups_db;") o manualmente (name --> groups_db)
7. python manage.py migrate
8. en consola (para crear permisos iniciales):
    python manage.py shell
    from api.models import Permission
    Permission.objects.get_or_create(name='admin')
    Permission.objects.get_or_create(name='editor')
    Permission.objects.get_or_create(name='reader')
    exit()
9. python manage.py runserver 8001

# CollectionService(express)
1. npm ci
2. cp .env.example .env
3. Editar credenciales de MongoDB
    MONGODB_URI
    SERVICE_TOKEN
4. node server.js

## Despliegue con Docker
### Requisitos
- Docker Desktop instalado y corriendo

### Pasos
1. Desde la raíz del repositorio, entra en `Sw2` con `cd Sw2`. Copia `.env.example` a `.env` y completa los valores de configuración.
2. Para desarrollo local, levanta los contenedores con el archivo adicional que publica AuthService en el puerto 8000.
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

3. Verifica el estado desde el mismo directorio.
```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml ps
```

### Reintentos de eliminación de cuenta

La eliminación guarda su progreso en MySQL. GroupService conserva el resultado
de la operación para recuperar los mismos grupos si se pierde una respuesta.
Aplica las migraciones de Django y Laravel antes de servir solicitudes con esta
versión. Los contenedores ejecutan ambas migraciones al arrancar.

AuthService reintenta las solicitudes pendientes cada minuto. El contenedor ya
inicia el planificador. Para un arranque manual, ejecuta `php artisan schedule:work`
desde `Sw2/AuthService` en otra terminal. Una respuesta HTTP 202 indica que la
solicitud quedó registrada y continuará en segundo plano.

