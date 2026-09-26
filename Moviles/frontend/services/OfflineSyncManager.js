import { useCallback, useEffect, useRef } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { useAuth } from '../store/authStore'
import {
    getPendingSongCreates,
    removePendingSongCreate,
    removePendingSongUpdate,
    removePendingSongDelete
} from './offlineSongs'
import { createSong, updateSong, deleteSong } from './songs'
import { addSongToCollection, removeSongFromCollection, deleteCollection, createCollection } from './collections'
import { getAllPendingCollectionOperations, removePendingCollectionRemoval, replaceLocalCollectionId } from './offlineCollections'

export default function OfflineSyncManager() {
    const { user } = useAuth()
    const syncing = useRef(false)

    const syncPendingSongs = useCallback(async () => {
        if (!user?.id || syncing.current) return

        const network = await NetInfo.fetch()
        if (network.isConnected !== true || network.isInternetReachable === false) return

        syncing.current = true

        try {
            const queue = await getPendingSongCreates(user.id)

            for (const item of queue) {
                try {

                    if(item.type === 'delete'){
                        try{
                            await deleteSong(item.songId)
                        } catch (error){
                            if (error.response?.status !== 404) throw error
                        }

                        await removePendingSongDelete(user.id, item.queueId)
                        continue
                    }

                    if (item.type === 'update') {
                        await updateSong(item.songId, item.payload)
                        await removePendingSongUpdate(user.id, item.queueId)
                    } else {
                        await createSong(item.payload)
                        await removePendingSongCreate(
                            user.id,
                            item.clientId,
                            item.localId
                        )
                    }
                } catch {
                    // Conserva esta operación y las siguientes para otro intento.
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
                            throw new Error('El servidor no devolvió la ID de la colección')
                        }

                        await replaceLocalCollectionId(user.id, item.localId, serverId)

                        for (const pendingOperation of collectionOperations){
                            if(
                                String(pendingOperation.collectionId) === String(item.localId)
                            ){
                                pendingOperation.collectionId = serverId
                            }
                        }
                        await removePendingCollectionRemoval(user.id, item.queueId)
                        continue
                    }

                    if(item.type === 'delete'){
                        try{
                            await deleteCollection(item.collectionId)
                        }catch (error){
                            if(error.response?.status !== 404) throw error
                        }

                        await removePendingCollectionRemoval(user.id, item.queueId)
                        continue
                    }

                    if (item.type === 'add') {
                        await addSongToCollection(item.collectionId, item.songId)
                    } else {
                        await removeSongFromCollection(item.collectionId, item.songId)
                    }

                    await removePendingCollectionRemoval(user.id, item.queueId)
                } catch (error) {
                    // 404: colección eliminada; 409 al agregar: ya estaba agregada.
                    if (
                        error.response?.status === 404 ||
                        (item.type === 'add' && error.response?.status === 409)
                    ) {
                        await removePendingCollectionRemoval(user.id, item.queueId)
                        continue
                    }

                    break
                }
            }
        } finally {
            syncing.current = false
        }
    }, [user?.id])

    useEffect(() => {
        syncPendingSongs()

        const unsubscribe = NetInfo.addEventListener((network) => {
            if (network.isConnected && network.isInternetReachable !== false) {
                syncPendingSongs()
            }
        })

        return unsubscribe
    }, [syncPendingSongs])

    return null
}