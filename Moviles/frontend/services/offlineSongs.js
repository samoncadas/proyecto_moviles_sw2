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

export async function updateOfflinePendingSong(
    userId,
    localId,
    payload,
    authors = []
) {
    if (!userId || !String(localId).startsWith('local-')) {
        throw new Error('Esta canción no es un borrador local')
    }

    const queue = await readQueue(userId)
    const pendingCreate = queue.find((item) => item.localId === localId)

    if (!pendingCreate) {
        throw new Error('El borrador ya fue sincronizado o no existe')
    }

    pendingCreate.payload = {
        ...pendingCreate.payload,
        ...payload,
        client_id: pendingCreate.clientId,
    }

    const localSong = {
        ...pendingCreate.payload,
        id: localId,
        id_user: userId,
        authors,
        pendingSync: true,
    }

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))
    await saveOfflineData(userId, 'song', localId, localSong)
    await saveOfflineData(userId, 'song-summary', localId, localSong)
}