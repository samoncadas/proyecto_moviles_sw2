<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Encore</title>
    <link rel="stylesheet" href="{{ asset('brand/encore.css') }}">
    <link rel="icon" href="{{ asset('brand/encore.png') }}">
</head>
<body>
    <main>
        <img class="brand" src="{{ asset('brand/encore.png') }}" alt="Encore">
        <h1>Tu música, tu repertorio, tu comunidad.</h1>
        <nav aria-label="Información de Encore">
            <a href="{{ route('terms') }}">Términos de uso</a>
            <a href="{{ route('privacy') }}">Privacidad</a>
            <a href="{{ route('account.deletion') }}">Eliminar cuenta</a>
        </nav>
    </main>
</body>
</html>
