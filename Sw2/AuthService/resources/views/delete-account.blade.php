<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Eliminar cuenta - ChordLyrics</title>
    <style>
        body{
            margin: 0;
            padding: 24px;
            background: #f4f4f8;
            color: #242331;
            font-family: Arial, sans-serif;
        }

        main{
            max-width: 480px;
            margin: 48px auto;
            padding: 28px;
            background: white;
            border-radius: 12px;
            box-shadow: 0 4px 20px #00000012;
        }

        h1 { margin-top: 0; }
        p { line-height: 1.5 }
        label { display: block; margin-top: 18px; font-weight: bold; }

        input{
            box-sizing: border-box;
            width: 100%;
            margin-top: 6px;
            padding: 12px;
            border: 1px solid #aaa;
            border-radius: 6px;
        }
        
        button{
            width: 100%;
            margin-top: 24px;
            padding: 13px;
            border: 0;
            border-radius: 6px;
            background: #b42318;
            color: white;
            font-weight: bold;
            cursor: pointer;
        }

        button:disabled { opacity: 0.6; }
        #status { margin-top: 18px; }
    </style>
</head>
<body>
    <main>
        <h1>Eliminar cuenta de ChordLyrics</h1>
        
        <p>
            Esta acción es permanente. Si hay otro usuario, tus canciones y colecciones
            personales se transferirán a esa cuenta. Los grupos con otros integrantes
            pasarán a un administrador existente o, si no lo hay, al miembro más antiguo.
            Los grupos sin otros integrantes y sus colecciones se eliminarán. Si no hay
            otro usuario que pueda recibir el contenido, tus canciones, colecciones
            personales y grupos se eliminarán.
        </p>

        <form id="delete-account-form">
            <label for="email">Correo de la cuenta</label>
            <input
                id="email"
                name="email"
                type="email"
                autocomplete="username"
                required
            >

            <label for="password">Contraseña</label>
            <input 
                id="password"
                name="password"
                type="password"
                autocomplete="current-password"
                required
            >

            <button id="submit-button" type="submit">
                Eliminar cuenta permanentemente
            </button>
        </form>

        <p id="status" role="status" aria-live="polite"></p>
    </main>

    <script>
        const form = document.getElementById('delete-account-form')
        const emailInput = document.getElementById('email')
        const passwordInput = document.getElementById('password')
        const submitButton = document.getElementById('submit-button')
        const statusMessage = document.getElementById('status')

        form.addEventListener('submit', async (event) => {
            event.preventDefault()
            submitButton.disabled = true
            statusMessage.textContent = 'Procesando solicitud...'

            try{
                const loginResponse = await fetch('/api/login', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify({
                        email: emailInput.value,
                        password: passwordInput.value
                    })
                })

                const loginData = await loginResponse.json().catch(() => ({}))

                if(!loginResponse.ok || !loginData.token){
                    throw new Error(
                        loginData.message || 'No se pudo verificar la cuenta.'
                    )
                }

                const deleteResponse = await fetch('/api/account', {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${loginData.token}`,
                        'Accept': 'application/json',
                    }
                })

                const deleteData = await deleteResponse.json().catch(() => ({}))

                if(!deleteResponse.ok || !deleteData.success){
                    throw new Error(
                        deleteData.message || 'No se pudo completar la eliminación.'
                    )
                }

                statusMessage.textContent =
                    deleteData.message || 'La cuenta fue eliminada.'
                form.reset()
            }catch(error){
                statusMessage.textContent=
                    error.message || 'Ocurrió un error. Inténtalo de nuevo.'
            } finally{
                passwordInput.value = ''
                submitButton.disabled = false
            }
        })
    </script>
</body>
</html>