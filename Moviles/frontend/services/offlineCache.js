import AsyncStorage from '@react-native-async-storage/async-storage'

const cacheKey = (userId, type, id) =>
    `@chordLyrics:offline:${userId}:${type}:${id}`

export async function saveOfflineData(userId, type, id, data) {
    if (!userId || id == null || data == null) return

    await AsyncStorage.setItem(
        cacheKey(userId, type, id),
        JSON.stringify(data)
    )
}

export async function getOfflineData(userId, type, id) {
    if (!userId || id == null) return null

    try {
        const storedData = await AsyncStorage.getItem(cacheKey(userId, type, id))
        return storedData ? JSON.parse(storedData) : null
    } catch {
        return null
    }
}

export async function getOfflineList(userId, type) {
    if (!userId) return []

    try {
        const prefix = `@chordLyrics:offline:${userId}:${type}:`
        const keys = (await AsyncStorage.getAllKeys())
            .filter((key) => key.startsWith(prefix))

        const entries = await AsyncStorage.multiGet(keys)

        return entries
            .map(([, value]) => {
                try {
                    return value ? JSON.parse(value) : null
                } catch {
                    return null
                }
            })
            .filter(Boolean)
    } catch {
        return []
    }
}

export async function removeOfflineData(userId, type, id) {
    if (!userId || id == null) return

    try {
        await AsyncStorage.removeItem(cacheKey(userId, type, id))
    } catch {
        // La limpieza de caché no debe bloquear la app.
    }
}