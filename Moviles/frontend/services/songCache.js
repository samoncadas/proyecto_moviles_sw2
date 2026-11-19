import { getSong } from './songs'
import { getOfflineData, getOfflineList, removeOfflineData, saveOfflineData } from './offlineCache'

export function isNetworkFailure(error) {
    return !error?.response && ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error?.code)
}

export async function forgetSong(userId, id) {
    // Las colecciones antiguas también guardan una copia de la letra.
    await saveOfflineData(userId, 'unavailable-song', id, true)
    await Promise.all([
        removeOfflineData(userId, 'song', id),
        removeOfflineData(userId, 'song-summary', id),
    ])
}

export async function visibleCachedSongs(userId, songs) {
    const visible = await Promise.all(songs.map(async song =>
        await getOfflineData(userId, 'unavailable-song', song.id) ? null : song
    ))
    return visible.filter(Boolean)
}

export async function reconcileSongCatalog(userId, serverIds) {
    const [summaries, downloads] = await Promise.all([
        getOfflineList(userId, 'song-summary'),
        getOfflineList(userId, 'song'),
    ])
    const isVisible = id => String(id).startsWith('local-') || serverIds.has(String(id))
    const removed = new Set([...summaries, ...downloads].map(song => String(song.id)).filter(id => !isVisible(id)))
    await Promise.all([...removed].map(id => forgetSong(userId, id)))
    return summaries.filter(song => isVisible(song.id))
}

export async function loadSongForUser(userId, id) {
    if (String(id).startsWith('local-')) return getOfflineData(userId, 'song', id)

    let response
    try {
        response = await getSong(id)
    } catch (error) {
        if ([403, 404, 410].includes(error.response?.status)) await forgetSong(userId, id)
        if (!isNetworkFailure(error)) throw error
        if (await getOfflineData(userId, 'unavailable-song', id)) return null
        return getOfflineData(userId, 'song', id)
    }
    await saveOfflineData(userId, 'song', id, response.data)
    await removeOfflineData(userId, 'unavailable-song', id)
    return response.data
}

export async function savedCollectionSongs(userId, entries) {
    const songs = await Promise.all(entries.map(entry => getOfflineData(userId, 'song', entry.id_song)))
    return visibleCachedSongs(userId, songs.filter(Boolean))
}

export async function downloadMissingSongs(userId, entries, onProgress) {
    const saved = await savedCollectionSongs(userId, entries)
    const ids = new Set(saved.map(song => String(song.id)))
    onProgress(saved.slice())
    for (const { id_song } of entries) {
        if (ids.has(String(id_song))) continue
        try {
            const song = await loadSongForUser(userId, id_song)
            if (song) {
                ids.add(String(song.id))
                saved.push(song)
                onProgress(saved.slice())
            }
        } catch (error) {
            if (error.response?.status === 401) throw error
            // Otra canción todavía puede descargarse aunque esta falle.
        }
    }
    return saved
}
