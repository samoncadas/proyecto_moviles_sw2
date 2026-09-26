import { useCallback, useEffect, useRef } from 'react'
import NetInfo from '@react-native-community/netinfo'
import { useAuth } from '../store/authStore'
import { createSong } from './songs'
import {
    getPendingSongCreates,
    removePendingSongCreate,
} from './offlineSongs'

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
                    await createSong(item.payload)
                    await removePendingSongCreate(
                        user.id,
                        item.clientId,
                        item.localId
                    )
                } catch {
                    // Mantiene esta canción y las siguientes para otro intento.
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