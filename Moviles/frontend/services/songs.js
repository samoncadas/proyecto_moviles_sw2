import api from './api'

export const getSongs = (search = '') =>
    api.get('/api/songs', { params: search ? { search } : {} })

export const getSong = (id) => api.get(`/api/song/${id}`)

export const createSong = (data) => api.post('/api/createSong', data)

export const updateSong = (id, data) => api.put(`/api/updateSong/${id}`, data)

export const deleteSong = (id) => api.delete(`/api/deleteSong/${id}`)

export const getAuthors = (search = '') =>
    api.get('/api/authors', { params: search ? { search } : {} })

export const createAuthor = (name, clientId) =>
    api.post('/api/createAuthor', {
        name,
        ...(clientId ? { client_id: clientId } : {})
    })