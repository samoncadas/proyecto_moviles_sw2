import AsyncStorage from '@react-native-async-storage/async-storage'
import {
    getOfflineData,
    removeOfflineData,
    saveOfflineData,
} from './offlineCache'

const queueKey = (userId) =>
    `@chordLyrics:pending-author-creates:${userId}`

async function readQueue(userId) {
    try {
        const value = await AsyncStorage.getItem(queueKey(userId))
        return value ? JSON.parse(value) : []
    } catch {
        return []
    }
}

export async function enqueueOfflineAuthor(userId, name) {
    if (!userId || !name?.trim()) {
        throw new Error('Faltan datos para crear el autor')
    }

    const clientId = `${userId}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`
    const localId = `local-author-${clientId}`

    const author = {
        id: localId,
        name: name.trim(),
        client_id: clientId,
        pendingSync: true,
    }

    const queue = await readQueue(userId)
    queue.push({
        type: 'create-author',
        queueId: `author-create-${clientId}`,
        clientId,
        localId,
        name: author.name,
    })

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue))
    await saveOfflineData(userId, 'author', localId, author)

    return author
}

export async function getPendingOfflineAuthors(userId) {
    return readQueue(userId)
}

export async function removePendingOfflineAuthor(userId, queueId) {
    const queue = await readQueue(userId)
    const item = queue.find((entry) => entry.queueId === queueId)
    const nextQueue = queue.filter((entry) => entry.queueId !== queueId)

    await AsyncStorage.setItem(queueKey(userId), JSON.stringify(nextQueue))

    if (item) {
        await removeOfflineData(userId, 'author', item.localId)
    }
}

export async function replaceOfflineAuthor(userId, localId, serverAuthor) {
    const cachedAuthor = await getOfflineData(userId, 'author', localId)

    await saveOfflineData(userId, 'author', serverAuthor.id, {
        ...cachedAuthor,
        ...serverAuthor,
        pendingSync: false,
    })

    // Mantiene la relación entre la ID temporal y la del servidor.
    await saveOfflineData(userId, 'author-alias', localId, {
        serverId: serverAuthor.id,
    })

    await removeOfflineData(userId, 'author', localId)
}

export async function resolveAuthorId(userId, author) {
    if (!String(author?.id).startsWith('local-author-')) {
        return author?.id
    }

    const alias = await getOfflineData(
        userId,
        'author-alias',
        author.id
    )

    return alias?.serverId || author.id
}