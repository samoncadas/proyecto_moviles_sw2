import api from './api'
import AsyncStorage from '@react-native-async-storage/async-storage'

export const register = async (name, email, password, acceptedTerms) => {
    const response = await api.post('/api/register', {
        name, 
        email, 
        password,
        accepted_terms: acceptedTerms
    })
    
    const data =response.data

    if(data.token && data.user){
        await AsyncStorage.setItem('token', data.token)
        await AsyncStorage.setItem('user', JSON.stringify(data.user))
    }
    
    return response.data
}

export const verifyEmail = async (email, code) => {
    const response = await api.post('/api/verifyEmail', { email, code })
    const { token, user } = response.data

    await AsyncStorage.setItem('token', token)
    await AsyncStorage.setItem('user', JSON.stringify(user))

    return response.data
}

export const resendVerificationCode = async (email) => {
    const response = await api.post('/api/resendVerificationCode', { email })
    return response.data
}

export const login = async (email, password) => {
    const response = await api.post('/api/login', { email, password })
    const { token, user } = response.data
    await AsyncStorage.setItem('token', token)
    await AsyncStorage.setItem('user', JSON.stringify(user))
    return response.data
}

export const acceptTerms = async () => {
    const response = await api.post('/api/acceptTerms')
    const storedUser = await AsyncStorage.getItem('user')

    if(storedUser){
        const user = {
            ...JSON.parse(storedUser),
            terms_accepted_at: response.data.terms_accepted_at,
        }

        await AsyncStorage.setItem('user', JSON.stringify(user))
    }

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

export const deleteAccount = async (userId) =>{
    const response = await api.delete('/api/account', { timeout: 90000 })

    try{
        const keys = await AsyncStorage.getAllKeys()

        const keysToRemove = keys.filter((key) => {
            if(key === 'token' || key === 'user') return true

            if(!userId) return false

            return(
                key.startsWith(`@Encore:offline:${userId}:`) ||
                key === `@Encore:pending-author-creates:${userId}` ||
                key === `@Encore:pending-collection-removals:${userId}` ||
                key === `@Encore:pending-song-creates:${userId}`
            )
        })

        await AsyncStorage.multiRemove(keysToRemove)
    } catch{
        await Promise.allSettled([
            AsyncStorage.removeItem('token'),
            AsyncStorage.removeItem('user')
        ])
    }

    return response.data
}

export const forgotPassword = async (email) => {
    const response = await api.post('/api/forgotPassword', { email })
    return response.data
}

export const resetPasswordWithCode = async (
    email,
    code,
    password,
    passwordConfirmation
) => {
    const response = await api.post('/api/resetPasswordWithCode', {
        email,
        code,
        password,
        password_confirmation: passwordConfirmation,
    })

    return response.data
}

export const getStoredUser = async () => {
    const user = await AsyncStorage.getItem('user')
    return user ? JSON.parse(user) : null
}

export const getStoredToken = async () => {
    return await AsyncStorage.getItem('token')
}
