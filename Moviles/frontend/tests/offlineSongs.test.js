import AsyncStorage from '@react-native-async-storage/async-storage'
import { deleteSong, getSong, updateSong } from '../services/songs'
import { getOfflineData, saveOfflineData } from '../services/offlineCache'
import { downloadMissingSongs, loadSongForUser, reconcileSongCatalog, visibleCachedSongs } from '../services/songCache'
import { enqueueOfflineSongDelete, enqueueOfflineSongUpdate, getPendingSongCreates } from '../services/offlineSongs'
import { useOfflineSync } from '../store/offlineSyncStore'
import OfflineSyncManager from '../services/OfflineSyncManager'
import { enqueueCollectionSongAddition, getAllPendingCollectionOperations } from '../services/offlineCollections'
import { addSongToCollection } from '../services/collections'
import { useFeedback } from '../store/feedbackStore'

jest.mock('@react-native-async-storage/async-storage', () =>
    require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('../services/songs', () => ({ getSong: jest.fn(), deleteSong: jest.fn(), updateSong: jest.fn() }))
jest.mock('../services/collections', () => ({ addSongToCollection: jest.fn() }))
jest.mock('../store/feedbackStore', () => {
    const feedback = { showAlert: jest.fn() }
    return { useFeedback: () => feedback }
})
jest.mock('../store/authStore', () => ({ useAuth: () => ({ user: { id: 1 } }) }))
jest.mock('../store/offlineSyncStore', () => ({ useOfflineSync: jest.fn() }))
jest.mock('@react-native-community/netinfo', () => ({
    fetch: async () => ({ isConnected: true }),
    addEventListener: () => () => {},
}))
jest.mock('react', () => ({
    useCallback: callback => callback,
    useEffect: effect => effect(),
    useRef: current => ({ current }),
}))

const song = { id: 7, id_user: 1, name: 'Ensayo', lyric: '[C]Hola' }
const offline = { code: 'ERR_NETWORK' }

test('la descarga parcial conserva las letras y reintenta únicamente la que falta', async () => {
    const entries = [7, 8, 9].map(id_song => ({ id_song }))
    getSong.mockRejectedValueOnce(offline).mockResolvedValueOnce({ data: { ...song, id: 9 } })
    const progress = jest.fn()
    expect(await downloadMissingSongs(1, entries, progress)).toHaveLength(2)
    getSong.mockResolvedValueOnce({ data: { ...song, id: 8 } })
    expect(await downloadMissingSongs(1, entries, progress)).toHaveLength(3)
    expect(getSong.mock.calls.map(([id]) => id)).toEqual([8, 9, 8])
    expect(await getOfflineData(1, 'song', 8)).toMatchObject({ lyric: song.lyric })
})

test('una sesión vencida conserva la edición hasta que la cuenta vuelve a autenticarse', async () => {
    await enqueueOfflineSongUpdate(1, song.id, { name: 'Nuevo título' })
    updateSong.mockRejectedValueOnce({ response: { status: 401 } })
    expect(await sync()).toMatchObject({ pendingCount: 1, hasError: true })
    expect(await getPendingSongCreates(2)).toEqual([])
    updateSong.mockResolvedValueOnce({})
    expect(await sync()).toMatchObject({ pendingCount: 0 })
    await sync()
    expect(updateSong).toHaveBeenCalledTimes(2)
})

function sync() {
    const finished = new Promise(resolve => {
        useOfflineSync.mockReturnValue({
            registerSync: () => () => {},
            updateStatus: state => { if (state.isSyncing === false) resolve(state) },
        })
    })
    OfflineSyncManager()
    return finished
}

beforeEach(async () => {
    await AsyncStorage.clear()
    jest.clearAllMocks()
    await saveOfflineData(1, 'song', song.id, song)
    await saveOfflineData(1, 'song-summary', song.id, song)
})

test.each([403, 404, 410])('una respuesta %i retira las copias visibles solo de esa cuenta', async status => {
    await saveOfflineData(2, 'song', song.id, song)
    getSong.mockRejectedValueOnce({ response: { status } })
    await expect(loadSongForUser(1, song.id)).rejects.toMatchObject({ response: { status } })
    getSong.mockRejectedValueOnce(offline)
    expect(await loadSongForUser(1, song.id)).toBeNull()
    expect(await visibleCachedSongs(1, [song])).toEqual([])
    expect(await getOfflineData(1, 'song-summary', song.id)).toBeNull()
    expect(await getOfflineData(2, 'song', song.id)).toEqual(song)
    getSong.mockResolvedValueOnce({ data: song })
    expect(await loadSongForUser(1, song.id)).toEqual(song)
    expect(await visibleCachedSongs(1, [song])).toEqual([song])
})

test('permite leer la copia en modo avión y propaga los errores del servidor', async () => {
    getSong.mockRejectedValueOnce(offline)
    expect(await loadSongForUser(1, song.id)).toEqual(song)
    getSong.mockRejectedValueOnce({ response: { status: 503 } })
    await expect(loadSongForUser(1, song.id)).rejects.toMatchObject({ response: { status: 503 } })
})

test('el catálogo retira una descarga obsoleta y conserva los borradores locales', async () => {
    const draft = { ...song, id: 'local-draft' }
    await saveOfflineData(1, 'song', draft.id, draft)
    await saveOfflineData(1, 'song-summary', draft.id, draft)
    await reconcileSongCatalog(1, new Set())
    expect(await getOfflineData(1, 'song', song.id)).toBeNull()
    expect(await visibleCachedSongs(1, [song, draft])).toEqual([draft])
    expect(await loadSongForUser(1, draft.id)).toEqual(draft)
})

test.each([200, 404])('el borrado pendiente con respuesta %i permite sincronizar la siguiente edición', async status => {
    await enqueueOfflineSongDelete(1, song.id)
    await saveOfflineData(1, 'song', 8, { ...song, id: 8 })
    await enqueueOfflineSongUpdate(1, 8, { name: 'Editada' })
    if (status === 404) deleteSong.mockRejectedValueOnce({ response: { status } })
    else deleteSong.mockResolvedValueOnce({})

    expect(await sync()).toMatchObject({ pendingCount: 0, hasError: false })
    expect(deleteSong).toHaveBeenCalledWith(7)
    expect(updateSong).toHaveBeenCalledWith(8, { name: 'Editada' })
    expect(await getPendingSongCreates(1)).toEqual([])
    expect(await getOfflineData(1, 'song', 7)).toBeNull()
})

test('un cambio de rol descarta la edición rechazada y permite sincronizar otra colección', async () => {
    await enqueueCollectionSongAddition(1, 'grupo', song)
    await enqueueCollectionSongAddition(1, 'personal', song)
    addSongToCollection.mockRejectedValueOnce({ response: { status: 403 } }).mockResolvedValueOnce({})
    expect(await sync()).toMatchObject({ pendingCount: 0 })
    expect(addSongToCollection).toHaveBeenCalledWith('personal', song.id)
    expect(await getAllPendingCollectionOperations(1)).toEqual([])
    expect(useFeedback().showAlert).toHaveBeenCalled()
})
