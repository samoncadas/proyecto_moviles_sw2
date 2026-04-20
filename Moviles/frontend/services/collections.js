import api from './api'

export const getCollections = () => api.get('/api/collections')

export const getCollection = (id) => api.get(`/api/collection/${id}`)

export const createCollection = (data) => api.post('/api/createCollection', data)

export const updateCollection = (id, data) => api.put(`/api/updateCollection/${id}`, data)

export const deleteCollection = (id) => api.delete(`/api/deleteCollection/${id}`)

export const addSongToCollection = (id, id_song) =>
    api.post(`/api/collection/${id}/addSong`, { id_song })

export const removeSongFromCollection = (id, id_song) =>
    api.delete(`/api/collection/${id}/removeSong/${id_song}`)
