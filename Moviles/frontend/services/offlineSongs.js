import AsyncStorage from '@react-native-async-storage/async-storage'
import {
    saveOfflineData,
    removeOfflineData,
} from './offlineCache'

const queueKey = (userId) => `@chordLyrics:pending-song-creates:${userId}`

async function readQueue(userId) {
    try {
        const value = await AsyncStorage.getItem(queueKey(userId))
        return value ? JSON.parse(value) : []
    } catch {
        return []
    }
}

export async function enqueueOfflineSong(userId, payload, authors = []) {
    if (!userId) throw new Error('No hay usuario activo')

    const clientId = `${userId}-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const localId = `local-${clientId}`

    const serverPayload = {
        ...payload,
        client_id: clientId,
    }

    const localSong = {
        ...serverPayload,
        id: localId,
        id_user: userId,
        authors,
        pendingSync: true,
    }

    const queue = await readQueue(userId)
    queue.push({ clientId, localId, payload: serverPayload })

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))
    await saveOfflineData(userId, 'song', localId, localSong)
    await saveOfflineData(userId, 'song-summary', localId, localSong)

    return localSong
}

export async function getPendingSongCreates(userId) {
    return readQueue(userId)
}

export async function removePendingSongCreate(userId, clientId, localId) {
    const queue = await readQueue(userId)
    const nextQueue = queue.filter((item) => item.clientId !== clientId)

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))
    await removeOfflineData(userId, 'song', localId)
    await removeOfflineData(userId, 'song-summary', localId)
}