jest.mock('../models/Collection', () => ({
    find: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
}))

process.env.SERVICE_TOKEN = 'test-token'

const request = require('supertest')
const express = require('express')
const collectionsRouter = require('../routes/collections')
const Collection = require('../models/Collection')

const app = express()
app.use(express.json())
app.use('/api/collections', collectionsRouter)

const TOKEN = 'test-token'

beforeEach(() => {
    jest.clearAllMocks()
})

// Test 9
test('GET /api/collections/ sin token retorna 401', async () => {
    const res = await request(app).get('/api/collections/')
    expect(res.status).toBe(401)
})

// Test 10
test('POST /api/collections/ sin nombre retorna 422', async () => {
    const res = await request(app)
        .post('/api/collections/')
        .set('authorization', TOKEN)
        .send({ user_id: 1 })
    expect(res.status).toBe(422)
    expect(res.body.errors).toHaveProperty('name')
})

// Test 11
test('POST /api/collections/ crea colección exitosamente', async () => {
    Collection.create.mockResolvedValue({ _id: 'abc123', name: 'Mi Colección' })
    const res = await request(app)
        .post('/api/collections/')
        .set('authorization', TOKEN)
        .send({ name: 'Mi Colección', user_id: 1 })
    expect(res.status).toBe(201)
    expect(res.body.success).toBe(true)
    expect(res.body.collection.name).toBe('Mi Colección')
})

// Test 12
test('GET /api/collections/:id retorna 404 si no existe', async () => {
    Collection.findById.mockResolvedValue(null)
    const res = await request(app)
        .get('/api/collections/abc123')
        .set('authorization', TOKEN)
        .query({ user_id: '1' })
    expect(res.status).toBe(404)
    expect(res.body.success).toBe(false)
})
