import AsyncStorage from '@react-native-async-storage/async-storage'
import api, { onSessionExpired } from '../services/api'

jest.mock('expo/virtual/env', () => ({ env: {} }))

jest.mock('@react-native-async-storage/async-storage', () =>
    require('@react-native-async-storage/async-storage/jest/async-storage-mock'))

test.each([false, true])('un 401 solo cierra la sesión que hizo la petición (renovada: %s)', async renewed => {
    await AsyncStorage.setItem('token', 'anterior')
    const expired = jest.fn()
    const unsubscribe = onSessionExpired(expired)
    try {
        await expect(api.get('/api/songs', { adapter: async config => {
            if (renewed) await AsyncStorage.setItem('token', 'nueva')
            throw Object.assign(new Error('401'), { config, response: { status: 401 } })
        } })).rejects.toThrow('401')
        expect(expired).toHaveBeenCalledTimes(renewed ? 0 : 1)
        expect(await AsyncStorage.getItem('token')).toBe(renewed ? 'nueva' : null)
    } finally {
        unsubscribe()
    }
})
