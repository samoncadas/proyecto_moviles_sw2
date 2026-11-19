import api from './api'

export const getGroups = () => api.get('/api/groups')

export const getGroup = (id) => api.get(`/api/groups/${id}`)

export const createGroup = (name) => api.post('/api/groups', { name })

export const updateGroup = (id, name) => api.put(`/api/groups/${id}`, { name })

export const deleteGroup = (id) => api.delete(`/api/groups/${id}`)

export const addMember = (group_id, email, permission) =>
    api.post(`/api/groups/${group_id}/members`, { email, permission })

export const updateMember = (group_id, user_id, permission) =>
    api.put(`/api/groups/${group_id}/members/${user_id}`, { permission })

export const removeMember = (group_id, user_id) =>
    api.delete(`/api/groups/${group_id}/members/${user_id}`)

export const getInvitations = () => api.get('/api/group-invitations')

export const resolveInvitation = (groupId, invitationId, action) =>
    api.post(`/api/groups/${groupId}/invitations/${invitationId}`, { action })

export const leaveGroup = (groupId, options) =>
    api.post(`/api/groups/${groupId}/leave`, options)
