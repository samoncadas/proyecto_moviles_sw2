# ChordLyrics Web

Aplicacion web estatica para consumir el backend desde el gateway.

## Uso

Abre `index.html` en el navegador o sirve esta carpeta con cualquier servidor estatico.

Por defecto usa:

```txt
http://localhost:8000
```

Todas las peticiones pasan por el gateway con rutas como:

```txt
http://localhost:8000/api/login
http://localhost:8000/api/songs
http://localhost:8000/api/groups
```

La URL del gateway se puede cambiar desde la barra lateral de la interfaz.
