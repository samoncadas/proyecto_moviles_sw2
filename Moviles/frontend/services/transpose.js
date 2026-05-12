import api from './api'

export const transpose = (data) => api.post('/api/transpose', data)

export const getTransposeHistory = () => api.get('/api/transpose/history')

export const getNotes = () => api.get('/api/transpose/notes')
