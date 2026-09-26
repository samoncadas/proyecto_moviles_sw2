import AsyncStorage from '@react-native-async-storage/async-storage'
import { getOfflineData, saveOfflineData } from './offlineCache'
import {
    getOfflineData,
    saveOfflineData,
    removeOfflineData
} from './offlineCache'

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
        (item) => item.type !== 'add' && String(item.collectionId) === String(collectionId)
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

export async function enqueueCollectionSongAddition(
    userId,
    collectionId,
    song
) {
    if (!userId || collectionId == null || !song?.id) {
        throw new Error('Faltan datos para agregar la canción a la colección')
    }

    const queue = await readQueue(userId)
    const alreadyQueued = queue.some(
        (item) =>
            item.type === 'add' &&
            String(item.collectionId) === String(collectionId) &&
            String(item.songId) === String(song.id)
    )

    if (!alreadyQueued) {
        queue.push({
            type: 'add',
            queueId: `collection-add-${userId}-${collectionId}-${song.id}`,
            collectionId,
            songId: song.id,
        })
    }

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))

    const cached = await getOfflineData(userId, 'collection', collectionId)

    if (cached) {
        const currentIds = new Set(
            (cached.collection?.songs || []).map((item) => String(item.id_song))
        )

        const nextCollection = {
            ...cached,
            collection: {
                ...cached.collection,
                songs: currentIds.has(String(song.id))
                    ? cached.collection.songs
                    : [
                          ...(cached.collection?.songs || []),
                          {
                              id_song: song.id,
                              order: cached.collection?.songs?.length || 0,
                          },
                      ],
            },
            songs: (cached.songs || []).some(
                (item) => String(item.id) === String(song.id)
            )
                ? cached.songs
                : [...(cached.songs || []), song],
        }

        await saveOfflineData(
            userId,
            'collection',
            collectionId,
            nextCollection
        )
    }
}

export async function getAllPendingCollectionOperations(userId) {
    return readQueue(userId)
}

export async function enqueueCollectionDeletion(userId, collectionId) {
    if (!userId || collectionId == null) {
        throw new Error('Faltan datos para eliminar la colección')
    }

    const queue = await readQueue(userId)

    // Al eliminar la colección, sus otras operaciones pendientes ya no aplican.
    const nextQueue = queue.filter(
        (item) => String(item.collectionId) !== String(collectionId)
    )

    nextQueue.push({
        type: 'delete',
        queueId: `collection-delete-${userId}-${collectionId}`,
        collectionId,
    })

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))

    await removeOfflineData(userId, 'collection', collectionId)
    await removeOfflineData(userId, 'collection-summary', collectionId)
}