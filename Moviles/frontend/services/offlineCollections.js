import AsyncStorage from '@react-native-async-storage/async-storage'
import {
    getOfflineData,
    saveOfflineData,
    removeOfflineData,
    getOfflineList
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
            item.type !== 'add' &&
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

    if (String(collectionId).startsWith('local-collection-')) {
        const nextQueue = queue.filter(
            (item) =>
                String(item.collectionId) !== String(collectionId) &&
                String(item.localId) !== String(collectionId)
        )

        await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))
        await removeOfflineData(userId, 'collection', collectionId)
        await removeOfflineData(userId, 'collection-summary', collectionId)
        return
    }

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

export async function enqueueOfflineCollection(userId, name) {
    if (!userId || !name?.trim()) {
        throw new Error('Faltan datos para crear la colección')
    }

    const clientId = `${userId}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`
    const localId = `local-collection-${clientId}`

    const collection = {
        id: localId,
        _id: localId,
        name: name.trim(),
        id_user: userId,
        id_group: null,
        songs: [],
        pendingSync: true,
        client_id: clientId,
    }

    const queue = await readQueue(userId)
    queue.push({
        type: 'create',
        queueId: `collection-create-${clientId}`,
        localId,
        clientId,
        payload: {
            name: collection.name,
            client_id: clientId,
        },
    })

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))
    await saveOfflineData(userId, 'collection-summary', localId, collection)
    await saveOfflineData(userId, 'collection', localId, {
        collection,
        songs: [],
    })

    return collection
}

export async function replaceLocalCollectionId(userId, localId, serverId) {
    const queue = await readQueue(userId)

    const nextQueue = queue.map((item) =>
        String(item.collectionId) === String(localId)
            ? { ...item, collectionId: serverId }
            : item
    )

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))

    const cachedSummary = await getOfflineData(
        userId,
        'collection-summary',
        localId
    )
    const cachedDetail = await getOfflineData(userId, 'collection', localId)

    if (cachedSummary) {
        await saveOfflineData(userId, 'collection-summary', serverId, {
            ...cachedSummary,
            id: serverId,
            _id: serverId,
            pendingSync: false,
        })
    }

    if (cachedDetail) {
        await saveOfflineData(userId, 'collection', serverId, {
            ...cachedDetail,
            collection: {
                ...cachedDetail.collection,
                id: serverId,
                _id: serverId,
                pendingSync: false,
            },
        })
    }

    await removeOfflineData(userId, 'collection-summary', localId)
    await removeOfflineData(userId, 'collection', localId)
}

export async function replaceLocalSongId(userId, localId, serverId) {
    const numericServerId = Number(serverId)
    const resolvedServerId = Number.isNaN(numericServerId)
        ? serverId
        : numericServerId

    const [cachedSong, cachedSummary] = await Promise.all([
        getOfflineData(userId, 'song', localId),
        getOfflineData(userId, 'song-summary', localId),
    ])

    if(cachedSong){
        await saveOfflineData(userId, 'song', resolvedServerId,{
            ...cachedSong,
            id: resolvedServerId,
            pendingSync: false,
        })
    }

    if(cachedSummary){
        await saveOfflineData(userId, 'song-summary', resolvedServerId, {
            ...cachedSummary,
            id: resolvedServerId,
            pendingSync: false
        })
    }

        

    const queue = await readQueue(userId)
    const updatedQueue = queue.map((item) =>
        String(item.songId) === String(localId)
            ? { ...item, songId: resolvedServerId }
            : item
    )

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(updatedQueue))

    const cachedCollections = await getOfflineList(userId, 'collection')

    for (const cached of cachedCollections) {
        const collectionId =
            cached.collection?._id || cached.collection?.id

        if (collectionId == null) continue

        const nextCached = {
            ...cached,
            collection: {
                ...cached.collection,
                songs: (cached.collection?.songs || []).map((item) =>
                    String(item.id_song) === String(localId)
                        ? { ...item, id_song: resolvedServerId }
                        : item
                ),
            },
            songs: (cached.songs || []).map((song) =>
                String(song.id) === String(localId)
                    ? { ...song, id: resolvedServerId }
                    : song
            ),
        }

        await saveOfflineData(
            userId,
            'collection',
            collectionId,
            nextCached
        )
    }
}

export async function removePendingCollectionOperationsForSong(
    userId,
    songId
) {
    const queue = await readQueue(userId)
    const nextQueue = queue.filter(
        (item) => String(item.songId) !== String(songId)
    )

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))
}