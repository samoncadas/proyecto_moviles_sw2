import { useCallback, useEffect, useRef } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { useAuth } from '../store/authStore'
import { useOfflineSync } from '../store/offlineSyncStore'
import {
    getPendingSongCreates,
    removePendingSongCreate,
    removePendingSongUpdate,
    removePendingSongDelete,
} from './offlineSongs'
import {
    createSong,
    updateSong,
    deleteSong,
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

export default function OfflineSyncManager() {
    const { user } = useAuth()
    const { updateStatus, registerSync } = useOfflineSync()
    const syncing = useRef(false)

    const syncPendingOperations = useCallback(async () => {
        if (!user?.id || syncing.current) return

        const [songQueue, collectionQueue] = await Promise.all([
            getPendingSongCreates(user.id),
            getAllPendingCollectionOperations(user.id),
        ])

        updateStatus({
            pendingCount: songQueue.length + collectionQueue.length,
        })

        const network = await NetInfo.fetch()
        const isConnected =
            network.isConnected === true &&
            network.isInternetReachable !== false

        updateStatus({ isConnected })

        if (!isConnected) return

        syncing.current = true
        let hasError = false
        updateStatus({ isSyncing: true, hasError: false })

        try {
            for (const item of songQueue) {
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
                        await updateSong(item.songId, item.payload)
                        await removePendingSongUpdate(user.id, item.queueId)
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
                } catch {
                    hasError = true
                    break
                }
            }

            const collectionOperations =
                await getAllPendingCollectionOperations(user.id)

            for (const item of collectionOperations) {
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
        } catch {
            hasError = true
        } finally {
            syncing.current = false

            const [remainingSongs, remainingCollections] = await Promise.all([
                getPendingSongCreates(user.id),
                getAllPendingCollectionOperations(user.id),
            ])

            updateStatus({
                pendingCount:
                    remainingSongs.length + remainingCollections.length,
                isSyncing: false,
                hasError,
            })
        }
    }, [user?.id, updateStatus])

    useEffect(() => {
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
            unregister()
            unsubscribe()
        }
    }, [registerSync, syncPendingOperations, updateStatus])

    return null
}