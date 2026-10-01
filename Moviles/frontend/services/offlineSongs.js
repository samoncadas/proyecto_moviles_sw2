import AsyncStorage from '@react-native-async-storage/async-storage'
import {
    saveOfflineData,
    removeOfflineData,
    getOfflineData,
    getOfflineList
} from './offlineCache'
import {removePendingCollectionOperationsForSong} from './offlineCollections'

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

export async function enqueueOfflineSongUpdate(
    userId,
    songId,
    payload,
    authors = []
) {
    if (!userId || songId == null) {
        throw new Error('Falta el usuario o el identificador de canción')
    }

    const existingSong = await getOfflineData(userId, 'song', songId)

    if (!existingSong) {
        throw new Error('La canción no está guardada en este dispositivo')
    }

    const queue = await readQueue(userId)
    const existingUpdate = [...queue].reverse().find(
        (item) =>
            item.type === 'update' &&
            String(item.songId) === String(songId)
    )

    const operation = existingUpdate || {
        type: 'update',
        queueId: `update-${userId}-${songId}-${Date.now()}`,
        songId,
    }

    operation.payload = payload

    if (!existingUpdate) {
        queue.push(operation)
    }

    const updatedSong = {
        ...existingSong,
        ...payload,
        id: songId,
        id_user: userId,
        authors,
        pendingSync: true,
    }

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))
    await saveOfflineData(userId, 'song', songId, updatedSong)
    await saveOfflineData(userId, 'song-summary', songId, updatedSong)
}

export async function removePendingSongUpdate(userId, queueId) {
    const queue = await readQueue(userId)
    const operation = queue.find((item) => item.queueId === queueId)

    if (!operation) return

    const nextQueue = queue.filter((item) => item.queueId !== queueId)
    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))

    const song = await getOfflineData(userId, 'song', operation.songId)

    if (song) {
        const syncedSong = { ...song, pendingSync: false }
        await saveOfflineData(userId, 'song', operation.songId, syncedSong)
        await saveOfflineData(userId, 'song-summary', operation.songId, syncedSong)
    }
}

export async function enqueueOfflineSongDelete(userId, songId) {
    if (!userId || songId == null) {
        throw new Error('Falta el usuario o el identificador de canción')
    }

    const queue = await readQueue(userId)

    // Si la canción solo existía en el dispositivo, cancela su creación.
    if (String(songId).startsWith('local-')) {
        const createOperation = queue.find(
            (item) => item.localId === songId
        )

        const nextQueue = queue.filter(
            (item) =>
                item.localId !== songId &&
                String(item.songId) !== String(songId)
        )

        await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))
        await removePendingCollectionOperationsForSong(userId, songId)
        await removeOfflineData(userId, 'song', songId)
        await removeOfflineData(userId, 'song-summary', songId)

        return createOperation ? 'local-draft' : 'local-only'
    }

    const existingDelete = queue.find(
        (item) =>
            item.type === 'delete' &&
            String(item.songId) === String(songId)
    )

    // Eliminar cancela una edición pendiente de esa misma canción.
    const nextQueue = queue.filter(
        (item) =>
            !(item.type === 'update' &&
                String(item.songId) === String(songId))
    )

    if (!existingDelete) {
        nextQueue.push({
            type: 'delete',
            queueId: `delete-${userId}-${songId}-${Date.now()}`,
            songId,
        })
    }

    const song = await getOfflineData(userId, 'song', songId)

    if (song) {
        const markedForDeletion = { ...song, pendingDelete: true }
        await saveOfflineData(userId, 'song', songId, markedForDeletion)
        await saveOfflineData(
            userId,
            'song-summary',
            songId,
            markedForDeletion
        )
    }

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))
    return 'queued'
}

export async function removePendingSongUpdate(
    userId,
    queueId,
    syncedPayload
) {
    const queue = await readQueue(userId)
    const operation = queue.find((item) => item.queueId === queueId)

    if (!operation) return

    const payloadChanged =
        JSON.stringify(operation.payload) !== JSON.stringify(syncedPayload)

    if (payloadChanged) return

    const nextQueue = queue.filter((item) => item.queueId !== queueId)
    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))

    const song = await getOfflineData(userId, 'song', operation.songId)

    if (song) {
        const hasAnotherPendingUpdate = nextQueue.some(
            (item) =>
                item.type === 'update' &&
                String(item.songId) === String(operation.songId)
        )

        const syncedSong = {
            ...song,
            pendingSync: hasAnotherPendingUpdate,
        }

        await saveOfflineData(userId, 'song', operation.songId, syncedSong)
        await saveOfflineData(
            userId,
            'song-summary',
            operation.songId,
            syncedSong
        )
    }
}

export async function replaceLocalAuthorId(userId, localId, serverAuthorId) {
    const numericServerId = Number(serverAuthorId)
    const resolvedServerId = Number.isNaN(numericServerId)
        ? serverAuthorId
        : numericServerId

    const queue = await readQueue(userId)
    const nextQueue = queue.map((item) => {
        if (!Array.isArray(item.payload?.author_ids)) return item

        return {
            ...item,
            payload: {
                ...item.payload,
                author_ids: item.payload.author_ids.map((authorId) =>
                    String(authorId) === String(localId)
                        ? resolvedServerId
                        : authorId
                ),
            },
        }
    })

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))

    for (const type of ['song', 'song-summary']) {
        const cachedSongs = await getOfflineList(userId, type)

        for (const song of cachedSongs) {
            const nextSong = {
                ...song,
                author_ids: Array.isArray(song.author_ids)
                    ? song.author_ids.map((authorId) =>
                          String(authorId) === String(localId)
                              ? resolvedServerId
                              : authorId
                      )
                    : song.author_ids,
                authors: (song.authors || []).map((author) =>
                    String(author.id) === String(localId)
                        ? { ...author, id: resolvedServerId }
                        : author
                ),
            }

            await saveOfflineData(userId, type, song.id, nextSong)
        }
    }
}