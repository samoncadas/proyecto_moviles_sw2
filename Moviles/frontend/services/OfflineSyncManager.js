import { useFeedback } from '../store/feedbackStore'
import { useCallback, useEffect, useRef } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { useAuth } from '../store/authStore'
import { useOfflineSync } from '../store/offlineSyncStore'
import {
    getPendingSongCreates,
    removePendingSongCreate,
    removePendingSongUpdate,
    removePendingSongDelete,
    replaceLocalAuthorId
} from './offlineSongs'
import {
    createSong,
    updateSong,
    deleteSong,
    createAuthor
} from './songs'
import {
    addSongToCollection,
    removeSongFromCollection,
    deleteCollection,
    createCollection,
} from './collections'
import {
    getAllPendingCollectionOperations,
    removePendingCollectionRemoval,
    replaceLocalCollectionId,
    replaceLocalSongId
} from './offlineCollections'
import {getPendingOfflineAuthors, removePendingOfflineAuthor, replaceOfflineAuthor } from './offlineAuthors'
import { removeOfflineData } from './offlineCache'

export default function OfflineSyncManager() {
    const { showAlert } = useFeedback()
    const { user } = useAuth()
    const { updateStatus, registerSync } = useOfflineSync()
    const syncing = useRef(false)
    const active = useRef(true)

    const syncPendingOperations = useCallback(async () => {
        if (!user?.id || syncing.current) return

        syncing.current = true
        let hasError = false
        try {
            const [authorQueue, songs, collections] = await Promise.all([
                getPendingOfflineAuthors(user.id),
                getPendingSongCreates(user.id),
                getAllPendingCollectionOperations(user.id),
            ])
            const network = await NetInfo.fetch()
            const isConnected = network.isConnected === true && network.isInternetReachable !== false
            updateStatus({ isConnected, pendingCount: authorQueue.length + songs.length + collections.length })
            if (!isConnected) return
            updateStatus({ isSyncing: true, hasError: false })

            let authorsSynced = true
            for (const item of authorQueue){
                if (!active.current) return
                try{
                    const response = await createAuthor(item.name, item.clientId)
                    const serverAuthor = response.data?.author

                    if(!serverAuthor?.id){
                        throw new Error('El servidor no devolvió el ID del autor')
                    }

                    await replaceLocalAuthorId(
                        user.id,
                        item.localId,
                        serverAuthor.id
                    )

                    await replaceOfflineAuthor(
                        user.id,
                        item.localId,
                        serverAuthor
                    )
                    await removePendingOfflineAuthor(user.id, item.queueId)
                } catch (error) {
                    if (error.response?.status === 401) throw error
                    hasError = true
                    authorsSynced = false
                    break
                }
            }

            const songQueue = authorsSynced
                ? await getPendingSongCreates(user.id)
                : []

            for (const item of songQueue) {
                if (!active.current) return
                try {
                    if (item.type === 'delete') {
                        try {
                            await deleteSong(item.songId)
                        } catch (error) {
                            if (error.response?.status !== 404) throw error
                        }

                        await removePendingSongDelete(user.id, item.queueId)
                        continue
                    }

                    if (item.type === 'update') {
                        const payloadBeingSynced = item.payload

                        await updateSong(item.songId, payloadBeingSynced)

                        await removePendingSongUpdate(user.id, item.queueId, payloadBeingSynced)
                    } else {
                        const response = await createSong(item.payload)
                        const serverSongId =
                            response.data?.song?.id || response.data?.id

                        if(!serverSongId){
                            throw new Error('El servidor no devolvió el ID de la canción')
                        }

                        await replaceLocalSongId(
                            user.id,
                            item.localId,
                            serverSongId
                        )

                        await removePendingSongCreate(
                            user.id,
                            item.clientId,
                            item.localId
                        )
                    }
                } catch (error) {
                    if (error.response?.status === 401) throw error
                    hasError = true
                    break
                }
            }

            const collectionOperations =
                await getAllPendingCollectionOperations(user.id)

            let permissionDenied = false
            for (const item of collectionOperations) {
                if (!active.current) return
                if(
                    item.type === 'add' &&
                    String(item.songId).startsWith('local-')
                ){
                    continue
                }
                try {
                    if (item.type === 'create') {
                        const response = await createCollection(item.payload)

                        let body = response.data?.body
                        if (typeof body === 'string') {
                            body = JSON.parse(body)
                        }

                        const serverId =
                            body?.collection?.id ||
                            body?.collection?._id ||
                            response.data?.collection?.id ||
                            response.data?.collection?._id

                        if (!serverId) {
                            throw new Error(
                                'El servidor no devolvió la ID de la colección'
                            )
                        }

                        await replaceLocalCollectionId(
                            user.id,
                            item.localId,
                            serverId
                        )

                        for (const pendingOperation of collectionOperations) {
                            if (
                                String(pendingOperation.collectionId) ===
                                String(item.localId)
                            ) {
                                pendingOperation.collectionId = serverId
                            }
                        }

                        await removePendingCollectionRemoval(
                            user.id,
                            item.queueId
                        )
                        continue
                    }

                    if (item.type === 'delete') {
                        try {
                            await deleteCollection(item.collectionId)
                        } catch (error) {
                            if (error.response?.status !== 404) throw error
                        }

                        await removePendingCollectionRemoval(
                            user.id,
                            item.queueId
                        )
                        continue
                    }

                    if (item.type === 'add') {
                        await addSongToCollection(
                            item.collectionId,
                            item.songId
                        )
                    } else {
                        await removeSongFromCollection(
                            item.collectionId,
                            item.songId
                        )
                    }

                    await removePendingCollectionRemoval(
                        user.id,
                        item.queueId
                    )
                } catch (error) {
                    if (error.response?.status === 403 && item.collectionId != null) {
                        await removeOfflineData(user.id, 'collection', item.collectionId)
                        await removeOfflineData(user.id, 'collection-summary', item.collectionId)
                        await removePendingCollectionRemoval(user.id, item.queueId)
                        permissionDenied = true
                        continue
                    }
                    if (
                        error.response?.status === 404 ||
                        (item.type === 'add' &&
                            error.response?.status === 409)
                    ) {
                        await removePendingCollectionRemoval(
                            user.id,
                            item.queueId
                        )
                        continue
                    }

                    hasError = true
                    break
                }
            }
            if (permissionDenied) {
                showAlert('Cambios sin aplicar', 'Tus permisos actuales impiden modificar una de las colecciones.')
            }
        } catch {
            hasError = true
        } finally {
            const [remainingAuthors, remainingSongs, remainingCollections] = await Promise.all([
                getPendingOfflineAuthors(user.id),
                getPendingSongCreates(user.id),
                getAllPendingCollectionOperations(user.id),
            ])

            syncing.current = false
            updateStatus({
                pendingCount:
                    remainingAuthors.length +
                    remainingSongs.length + 
                    remainingCollections.length,
                isSyncing: false,
                hasError,
            })
        }
    }, [user?.id, updateStatus])

    useEffect(() => {
        active.current = true
        const unregister = registerSync(syncPendingOperations)

        syncPendingOperations()

        const unsubscribe = NetInfo.addEventListener((network) => {
            const isConnected =
                network.isConnected === true &&
                network.isInternetReachable !== false

            updateStatus({ isConnected })

            if (isConnected) {
                syncPendingOperations()
            }
        })

        return () => {
            active.current = false
            unregister()
            unsubscribe()
        }
    }, [registerSync, syncPendingOperations, updateStatus])

    return null
}
