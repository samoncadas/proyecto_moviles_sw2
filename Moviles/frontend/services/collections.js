import api from './api'

export const getCollections = () => api.get('/api/collections')

export const getGroupCollections = (groupId) => api.get(`/api/collections/group/${groupId}`)

export const getCollection = (id) => api.get(`/api/collection/${id}`)

export const createCollection = (data) => api.post('/api/createCollection', data)

export const updateCollection = (id, data) => api.put(`/api/updateCollection/${id}`, data)

export const assignCollectionToGroup = (id, groupId) =>
    api.put(`/api/updateCollection/${id}`, { id_group: groupId })

export const deleteCollection = (id) => api.delete(`/api/deleteCollection/${id}`)

export const deleteGroupCollection = (id) =>
    api.delete(`/api/deleteCollection/${id}`, { data: { group_admin_delete: true } })

export const addSongToCollection = (id, id_song) =>
    api.post(`/api/collection/${id}/addSong`, { id_song })

export const removeSongFromCollection = (id, id_song) =>
    api.delete(`/api/collection/${id}/removeSong/${id_song}`)

export function canEditCollection(collection, userId) {
    if (!collection || userId == null) return false
    if (collection.id_group == null) return collection.id_user === userId
    return ['admin', 'editor'].includes(collection.group_permission)
}
