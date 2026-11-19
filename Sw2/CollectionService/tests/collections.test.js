jest.mock('../models/Collection', () => ({
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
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

test('GET /api/collections/ sin token retorna 401', async () => {
    const response = await request(app).get('/api/collections/')

    expect(response.status).toBe(401)
})

test('POST /api/collections/ sin nombre retorna 422', async () => {
    const response = await request(app)
        .post('/api/collections/')
        .set('authorization', TOKEN)
        .send({ user_id: 1 })

    expect(response.status).toBe(422)
    expect(response.body.errors).toHaveProperty('name')
})

test('POST /api/collections/ crea una colección', async () => {
    Collection.create.mockResolvedValue({
        _id: 'abc123',
        name: 'Mi colección',
    })

    const response = await request(app)
        .post('/api/collections/')
        .set('authorization', TOKEN)
        .send({ name: 'Mi colección', user_id: 1 })

    expect(response.status).toBe(201)
    expect(response.body.collection).toEqual({
        id: 'abc123',
        name: 'Mi colección',
    })
})

test('GET /api/collections/:id inexistente retorna 404', async () => {
    Collection.findById.mockResolvedValue(null)

    const response = await request(app)
        .get('/api/collections/abc123')
        .set('authorization', TOKEN)
        .query({ user_id: 1 })

    expect(response.status).toBe(404)
})
test('disolver devuelve las colecciones del grupo a sus propietarios', async () => {
    Collection.updateMany.mockResolvedValue({ modifiedCount: 2 })
    const response = await request(app).post('/api/collections/internal/dissolve/7').set('authorization', TOKEN)
    expect(response.status).toBe(200)
    expect(Collection.updateMany).toHaveBeenCalledWith({ id_group: 7 }, { $set: { id_group: null } })
})

test('eliminar colecciones personales conserva las compartidas', async () => {
    Collection.deleteMany.mockResolvedValue({ deletedCount: 2 })
    const response = await request(app).delete('/api/collections/internal/personal/12').set('authorization', TOKEN)
    expect(response.status).toBe(200)
    expect(Collection.deleteMany).toHaveBeenCalledWith({ id_user: 12, id_group: null })
})
