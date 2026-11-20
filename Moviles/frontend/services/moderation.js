import api from './api'

export const submitReport = async ({
    targetType,
    targetId,
    reason,
    details,
    source,
}) => {
    const response = await api.post('/api/reports', {
        target_type: targetType,
        target_id: String(targetId),
        reason,
        details: details || null,
        ...(source && { source: { type: source.type, id: String(source.id) } }),
    })

    return response.data
}

export const blockUser = async (userId) => {
    const response = await api.post(`/api/users/${userId}/block`)
    return response.data
}

export const unblockUser = async (userId) => {
    const response = await api.delete(`/api/users/${userId}/block`)
    return response.data
}

export const getBlockedUsers = async () => {
    const response = await api.get('/api/users/blocked')
    return response.data.users || []
}

export const getModerationReports = async () => {
    const response = await api.get('/api/moderation/reports')
    return response.data.reports?.data || []
}

export const updateModerationReport = async (reportId, status) => {
    const response = await api.patch(`/api/moderation/reports/${reportId}`, {
        status,
    })
    return response.data
}

export const removeReportedContent = async (reportId) => {
    const response = await api.delete(
        `/api/moderation/reports/${reportId}/content`
    )
    return response.data
}
export const getReportDetail = async id => (await api.get(`/api/moderation/reports/${id}`)).data

export const getReportSong = async (reportId, songId) =>
    (await api.get(`/api/moderation/reports/${reportId}/songs/${songId}`)).data
