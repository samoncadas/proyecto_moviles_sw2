require('dotenv').config()
const  express = require('express')
const admin = require('firebase-admin')
const transpose = require('./routes/transpose')

const serviceAccount = require('./firebase-credentials.json')

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DATABASE_URL
})

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())
app.use('/api', transpose)

app.listen(PORT, () => {
    console.log(`Transpose Service corriendo en puerto ${PORT}`)
})