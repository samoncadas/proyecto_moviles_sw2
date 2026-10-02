import api from './api'
import AsyncStorage from '@react-native-async-storage/async-storage'

export const register = async (name, email, password) => {
    const response = await api.post('/api/register', {
        name, 
        email, 
        password 
    })
    
    const data =response.data

    if(data.token && data.user){
        await AsyncStorage.setItem('token', data.token)
        await AsyncStorage.setItem('user', JSON.stringify(data.user))
    }
    
    return response.data
}

export const login = async (email, password) => {
    const response = await api.post('/api/login', { email, password })
    const { token, user } = response.data
    await AsyncStorage.setItem('token', token)
    await AsyncStorage.setItem('user', JSON.stringify(user))
    return response.data
}

export const logout = async () => {
    try {
        await api.post('/api/logout')
    } finally {
        await AsyncStorage.removeItem('token')
        await AsyncStorage.removeItem('user')
    }
}

export const forgotPassword = async (email) => {
    const response = await api.post('/api/forgotPassword', { email })
    return response.data
}

export const getStoredUser = async () => {
    const user = await AsyncStorage.getItem('user')
    return user ? JSON.parse(user) : null
}

export const getStoredToken = async () => {
    return await AsyncStorage.getItem('token')
}
