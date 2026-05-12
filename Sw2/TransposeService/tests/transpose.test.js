jest.mock('firebase-admin/database', () => ({ getDatabase: jest.fn() }))

process.env.SERVICE_TOKEN = 'test-token'

const { transposeChord, getSemitones } = require('../utils/transpose')
const request = require('supertest')
const express = require('express')
const transposeRouter = require('../routes/transpose')

const app = express()
app.use(express.json())
app.use('/api', transposeRouter)

// Test 13
test('transposeChord: C sube 7 semitonos resulta en G', () => {
    expect(transposeChord('C', 7)).toBe('G')
})

// Test 14
test('getSemitones: de C a G retorna 7', () => {
    expect(getSemitones('C', 'G')).toBe(7)
})

// Test 15
test('GET /api/notes retorna el arreglo de notas musicales', async () => {
    const res = await request(app).get('/api/notes')
    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(Array.isArray(res.body.notes)).toBe(true)
    expect(res.body.notes[0]).toBe('C')
})
