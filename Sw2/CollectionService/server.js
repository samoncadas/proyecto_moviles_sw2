require('dotenv').config()

const express = require('express')
const connectDB = require('./mongo')
const collections = require('./routes/collections')

const app = express()
const PORT = process.env.PORT || 3000

app.use(express.json())

connectDB()

app.use('/api/collections', collections)

app.listen(PORT, () => {
    console.log(`Collections Service corriendo en puerto ${PORT}`)
})