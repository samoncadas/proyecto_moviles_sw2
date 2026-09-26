import AsyncStorage from '@react-native-async-storage/async-storage'
import { getOfflineData, saveOfflineData } from './offlineCache'

const queueKey = (userId) =>
    `@chordLyrics:pending-collection-removals:${userId}`

async function readQueue(userId) {
    try {
        const value = await AsyncStorage.getItem(queueKey(userId))
        return value ? JSON.parse(value) : []
    } catch {
        return []
    }
}

export async function getPendingCollectionRemovals(userId, collectionId) {
    const queue = await readQueue(userId)

    return queue.filter(
        (item) => String(item.collectionId) === String(collectionId)
    )
}

export async function enqueueCollectionSongRemoval(
    userId,
    collectionId,
    songId
) {
    if (!userId || collectionId == null || songId == null) {
        throw new Error('Faltan datos para quitar la canción de la colección')
    }

    const queue = await readQueue(userId)
    const exists = queue.some(
        (item) =>
            String(item.collectionId) === String(collectionId) &&
            String(item.songId) === String(songId)
    )

    if (!exists) {
        queue.push({
            queueId: `collection-removal-${userId}-${collectionId}-${songId}`,
            collectionId,
            songId,
        })
    }

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))

    // Actualiza también la colección guardada para reflejar el cambio offline.
    const cached = await getOfflineData(userId, 'collection', collectionId)

    if (cached) {
        const nextCollection = {
            ...cached,
            collection: {
                ...cached.collection,
                songs: (cached.collection?.songs || []).filter(
                    (item) => String(item.id_song) !== String(songId)
                ),
            },
            songs: (cached.songs || []).filter(
                (song) => String(song.id) !== String(songId)
            ),
        }

        await saveOfflineData(
            userId,
            'collection',
            collectionId,
            nextCollection
        )
    }
}

export async function removePendingCollectionRemoval(userId, queueId) {
    const queue = await readQueue(userId)
    const nextQueue = queue.filter((item) => item.queueId !== queueId)

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))
}

export async function getAllPendingCollectionRemovals(userId) {
    return readQueue(userId)
}