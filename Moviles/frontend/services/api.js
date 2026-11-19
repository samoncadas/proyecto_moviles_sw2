import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'

const API_URL = process.env.EXPO_PUBLIC_API_URL
const expirationListeners = new Set()

export function onSessionExpired(listener) {
    expirationListeners.add(listener)
    return () => expirationListeners.delete(listener)
}

const api = axios.create({
    baseURL: API_URL,
    headers: { 'Content-Type': 'application/json' },
    timeout: 10000,
})

api.interceptors.request.use(async (config) => {
    const token = await AsyncStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

api.interceptors.response.use(
    (response) => {
        // Unwrap gateway's {status, body} proxy format
        if (response.data && typeof response.data.body === 'string' && response.data.status !== undefined) {
            const httpStatus = response.data.status
            try { response.data = JSON.parse(response.data.body) } catch { response.data = response.data.body }
            if (httpStatus >= 400) {
                const err = new Error(response.data?.message || 'Error')
                err.response = { status: httpStatus, data: response.data }
                return Promise.reject(err)
            }
        }
        return response
    },
    async (error) => {

        if (error.response?.status === 401 && error.config?.headers?.Authorization) {
            const token = await AsyncStorage.getItem('token')
            if (token && error.config.headers.Authorization === `Bearer ${token}`) {
                await AsyncStorage.multiRemove(['token', 'user'])
                expirationListeners.forEach(listener => listener(token))
            }
        }
        return Promise.reject(error)
    }
)

export default api
