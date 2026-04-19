# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Mobile app for musicians to view song lyrics and chords in ChordPro format, organize them in collections, and share them in groups. The architecture consists of a React Native frontend and 5 backend microservices.

## Repository Structure

```
proyecto_moviles_sw2/
├── Moviles/frontend/       # React Native (Expo) mobile app
└── Sw2/                    # Backend microservices
    ├── AuthService/        # Laravel — API Gateway (port 8000, MySQL)
    ├── SongService/        # Flask — Songs & authors (port 5001, PostgreSQL)
    ├── GroupService/       # Django — Groups & members (port 8001, PostgreSQL)
    ├── CollectionService/  # Express — Collections (port 3000, MongoDB)
    └── TransposeService/   # Express — Chord transposition (port 3001, Firebase)
```

---

## Backend: Microservices

### Architecture Pattern

All external requests go through **AuthService** (API Gateway on port 8000), which validates JWT tokens and proxies requests to internal services using a shared `SERVICE_TOKEN` header. Internal services never receive direct external traffic.

Inter-service communication: `Frontend → AuthService (JWT) → Other services (SERVICE_TOKEN + user_id)`

### 1. AuthService (Laravel 10)

```bash
cd Sw2/AuthService
composer install
cp .env.example .env   # Set DB_DATABASE, DB_USERNAME, DB_PASSWORD, JWT_SECRET
php artisan key:generate
php artisan jwt:secret
php artisan migrate
php artisan db:seed
php artisan serve --port=8000
```

Tests: `php artisan test`

### 2. SongService (Flask/Python)

```bash
cd Sw2/SongService
python -m venv venv && source venv/Scripts/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env   # Set DATABASE_URL (PostgreSQL songs_db), SERVICE_TOKEN
flask db upgrade
python api/app.py
```

Tests: `pytest`

### 3. GroupService (Django/Python)

```bash
cd Sw2/GroupService/mi_api
python -m venv venv && source venv/Scripts/activate
pip install -r requirements.txt
cp .env.example .env   # Set DATABASE_URL (PostgreSQL groups_db), SERVICE_TOKEN
python manage.py migrate
# Seed permissions (required once):
# python manage.py shell → Permission.objects.get_or_create(name='admin'), etc.
python manage.py runserver 8001
```

Tests: `python manage.py test`

### 4. CollectionService (Express/Node.js)

```bash
cd Sw2/CollectionService
npm install
cp .env.example .env   # Set MONGODB_URI (collections_db), SERVICE_TOKEN
node server.js
```

### 5. TransposeService (Express/Node.js)

```bash
cd Sw2/TransposeService
npm install
cp .env.example .env   # Set FIREBASE_DATABASE_URL, SERVICE_TOKEN
# Place firebase-credentials.json in root
node server.js
```

### Database Summary

| Service | DB Type | DB Name | Port |
|---|---|---|---|
| AuthService | MySQL | laravel | 3306 |
| SongService | PostgreSQL | songs_db | 5432 |
| GroupService | PostgreSQL | groups_db | 5432 |
| CollectionService | MongoDB | collections_db | 27017 |
| TransposeService | Firebase Realtime | — | — |

---

## Frontend: React Native (Expo)

```bash
cd Moviles/frontend
npm install
npm start           # Expo dev server
npm run android     # Android
npm run ios         # iOS
npm run web         # Web
```

### Tech Stack

- **Routing**: Expo Router (file-based, in `app/`)
- **Styling**: NativeWind (Tailwind CSS for React Native)
- **State**: React Context API (`store/authStore.js`)
- **HTTP**: Axios with interceptors (`services/api.js`)
- **Persistence**: AsyncStorage for JWT token and user object

### Navigation Structure

- `app/(auth)/` — Public routes: login, register, forgot-password
- `app/(tabs)/` — Protected tab routes: home, collections, groups, profile
- `app/_layout.jsx` — Root layout, wraps app in `AuthProvider`

### Authentication Flow

1. JWT stored in AsyncStorage on login
2. `services/api.js` Axios instance attaches `Authorization: Bearer <token>` to every request
3. 401 responses trigger logout (clear AsyncStorage + reset auth context)
4. All API calls target AuthService at `http://<host>:8000`

### Key Components

- `components/ChordProViewer.jsx` — Renders ChordPro format (chord annotations above lyrics)
- `services/` — One file per microservice domain (auth, songs, collections, groups, transpose)

---

## Permissions Model (Groups)

Three roles managed by GroupService: `admin`, `editor`, `reader`. The Permission records must be seeded manually into the groups_db before the service can be used (see GroupService setup above).

## Load Testing

Performance tests use Locust (Python). Test scripts and results are in `Sw2/Resultados_Tests/`.
