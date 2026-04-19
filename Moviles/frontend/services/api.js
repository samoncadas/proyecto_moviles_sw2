import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'

const API_URL = 'http:://172.0.0.1:8000'

const api = axios.create({
    baseURL: API_URL,
    headers: {'Content-Type': 'application/json'},
    timeout: 10000
})

api.interceptors-request.use(async (config) => {
    const token = await AsyncStorage.getItem('token')
    if (token) config.headers.Authorization = `Beare ${token}`
    return config
})

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        if (error.response?.status === 401) {
            await AsyncStorage.removeItem('token')
            await AsyncStorage.removeItem('user')
        }
        return Promise.reject(error)
    }
)

export default api