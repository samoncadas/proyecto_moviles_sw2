import SongCollectionPicker from '../../components/SongCollectionPicker'
import { useFeedback } from '../../store/feedbackStore'
import { isNetworkFailure, loadSongForUser, reconcileSongCatalog, visibleCachedSongs } from '../../services/songCache'
import { useState, useCallback } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, TextInput,
    ActivityIndicator, RefreshControl, StyleSheet,
} from 'react-native'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getSongs } from '../../services/songs'
import SongCard from '../../components/SongCard'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import {useAuth} from '../../store/authStore'
import {
    saveOfflineData,
    getOfflineList,
    removeOfflineData
} from '../../services/offlineCache'
import { useOfflineSync } from '../../store/offlineSyncStore'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import EmptyState from '../../components/EmptyState'

export default function Home() {
    const { showAlert, showToast } = useFeedback()
    const [allSongs, setAllSongs] = useState([])
    const [selected, setSelected] = useState([])
    const [pickerSongs, setPickerSongs] = useState(null)
    const selecting = selected.length > 0
    const toggleSong = song => setSelected(previous => previous.some(s => s.id === song.id)
        ? previous.filter(s => s.id !== song.id) : [...previous, song])
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [offlineSongIds, setOfflineSongIds] = useState(new Set())
    const [savingOfflineId, setSavingOfflineId] = useState(null)
    const navigation = useNavigation()
    const {user} = useAuth()
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const{
        pendingCount,
        isSyncing,
        hasError,
        isConnected,
        retrySync,
    } = useOfflineSync()

    const refreshOfflineSongIds = useCallback(async () => {
        const cachedDetails = await getOfflineList(user?.id, 'song')

        setOfflineSongIds(
            new Set(cachedDetails.map((song) => String(song.id)))
        )
    }, [user?.id])

    const fetchSongs = useCallback(async () => {
        try{
            const res = await getSongs()
            if (!Array.isArray(res.data)) throw new Error('Catálogo no válido')
            const serverSongs = res.data
            const serverIds = new Set(serverSongs.map(song => String(song.id)))
            const cachedSongs = await reconcileSongCatalog(user?.id, serverIds)

            const hiddenIds = new Set(
                cachedSongs
                    .filter((song) => song.pendingDelete)
                    .map((song) => String(song.id))
            )

            const visibleServerSongs = serverSongs.filter(
                (song) => !hiddenIds.has(String(song.id))
            )

            const pendingSongs = cachedSongs.filter(
                (song) => song.pendingSync && !song.pendingDelete
            )

            const pendingById = new Map(
                pendingSongs.map((song) => [String(song.id), song])
            )

            const protectedIds = new Set(
                cachedSongs
                    .filter((song) => song.pendingSync || song.pendingDelete)
                    .map((song) => String(song.id))
            )

            await refreshOfflineSongIds()

            const mergedServerSongs = visibleServerSongs.map(
                (song) => pendingById.get(String(song.id)) || song
            )

            const pendingOnlySongs = pendingSongs.filter(
                (song) => !serverIds.has(String(song.id))
            )

            setAllSongs([...mergedServerSongs, ...pendingOnlySongs])

            await Promise.all(
                serverSongs
                .filter((song) => !protectedIds.has(String(song.id)))
                    .map((song) =>
                        saveOfflineData(user?.id, 'song-summary', song.id, song)
                    )
            )
        } catch (error) {
            if (!isNetworkFailure(error)) {
                setAllSongs([])
                showAlert('Error', 'No se pudo cargar el catálogo de canciones.')
                return
            }
            const cachedSummaries = await getOfflineList(user?.id, 'song-summary')
            const cachedDetails = await getOfflineList(user?.id, 'song')

            const availableIds = new Set(
                cachedDetails.map((song) => String(song.id))
            )

            setOfflineSongIds(availableIds)

            const availableSongs = cachedSummaries.filter(
                (song) =>
                    !song.pendingDelete &&
                    availableIds.has(String(song.id))
            )

            setAllSongs(await visibleCachedSongs(user?.id, availableSongs))
            
            if(availableSongs.length === 0){
                showAlert(
                    'Sin conexión',
                    'No hay canciones completas guardadas en este dispositivo'
                )
            }

        } finally{
            setLoading(false)
            setRefreshing(false)
        }
    }, [user?.id, refreshOfflineSongIds])

    useFocusEffect(useCallback(() => { fetchSongs() }, [fetchSongs]))

    const songs = search.trim()
        ? allSongs.filter((s) => s.name.toLowerCase().includes(search.toLowerCase()))
        : allSongs

    const handleSearch = (text) => setSearch(text)

    const handleSaveOffline = async (song) => {
        const songId = String(song.id)
        setSavingOfflineId(songId)

        try{
            const saved = await loadSongForUser(user?.id, song.id)
            if (!saved) throw new Error('Canción no disponible')

            setOfflineSongIds((current) => new Set(current).add(songId))
            showToast('Guardada', 'Podrás abrir esta canción sin conexión')
        } catch{
            showAlert(
                'Error',
                'No se pudo guardar la canción. Comprueba tu conexión a internet e inténtalo de nuevo'
            )
        } finally{
            setSavingOfflineId(null)
        }
    }

    const handleRemoveOffline = async(song) => {
        const songId = String(song.id)

        try{
            await removeOfflineData(user?.id, 'song', song.id)

            setOfflineSongIds((current) => {
                const next = new Set(current)
                next.delete(songId)
                return next
            })

            if(!isConnected){
                setAllSongs((current) =>
                    current.filter((item) => String(item.id) !== songId)
                )
            }

            showToast(
                'Descarga eliminada',
                'La canción seguirá disponible cuando tengas conexión'
            )
        } catch{
            showAlert('Error', 'No se pudo quitar la descarga')
        }
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                {selecting ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cancelar selección" onPress={() => setSelected([])}>
                        <Ionicons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={{ flex: 1, color: colors.text }}>{selected.length} seleccionadas</Text>
                    <TouchableOpacity accessibilityRole="button" onPress={() => setPickerSongs(selected)} style={{ paddingVertical: 12 }}>
                        <Text style={{ color: colors.primary }}>Agregar a colección</Text>
                    </TouchableOpacity>
                </View> : <Text style={styles.title}>Canciones</Text>}
                <View style={styles.searchBar}>
                    <Ionicons name="search" size={18} color={colors.textMuted} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Buscar canciones..."
                        placeholderTextColor={colors.textMuted}
                        value={search}
                        onChangeText={handleSearch}
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => handleSearch('')}>
                            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {(pendingCount > 0 || !isConnected) && (
                <View style={styles.syncBanner}> 
                    <View style={styles.syncInfo}>
                        <Text style={styles.syncTitle}>
                            {!isConnected
                                ? 'Modo sin conexión'
                                : isSyncing
                                    ? 'Sincronizando cambios...'
                                    : hasError
                                        ? 'Hay cambios pendientes'
                                        : 'Cambios pendientes'}
                        </Text>
                        <Text style={styles.syncMessage}>
                            {!isConnected
                                ? pendingCount > 0
                                    ? `${pendingCount} operacion(es) se enviarán al recuperar la conexión`
                                    : 'Puedes consultar tus canciones guardadas en este dispositivo'
                                : `${pendingCount} operación(es) por sincronizar`
                            }
                        </Text>
                    </View>
                    
                    {pendingCount > 0 && (
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Reintentar sincronización"
                            style={[
                                styles.syncButton,
                                (!isConnected || isSyncing) && styles.syncButtonDisabled,
                            ]}
                            onPress={retrySync}
                            disabled={!isConnected || isSyncing}
                        >
                            <Text style={styles.syncButtonText}>
                                {isSyncing ? 'En curso' : 'Reintentar'}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            {loading ? (
                <LoadingSkeleton variant="song" count={5} />
            ) : (
                <FlatList
                    data={songs}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                        <SongCard
                            song={item}
                            selecting={selecting}
                            selected={selected.some(s => s.id === item.id)}
                            onSelect={() => toggleSong(item)}
                            onAdd={() => setPickerSongs([item])}
                            onPress={() => selecting ? toggleSong(item) :
                                navigation.navigate('SongDetail', {id: item.id})
                            }
                            onSaveOffline={() => handleSaveOffline(item)}
                            onRemoveOffline={() => handleRemoveOffline(item)}
                            isSavedOffline={
                                offlineSongIds.has(String(item.id)) || Boolean(item.pendingSync)
                            }
                            isSavingOffline={savingOfflineId === String(item.id)}
                            canSaveOffline={isConnected}
                        />
                    )}
                    contentContainerStyle={styles.list}
                    ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchSongs() }} colors={[colors.primary]} />
                    }
                    ListEmptyComponent={
                        <EmptyState
                            icon="musical-notes-outline"
                            title="Aún no hay canciones"
                            message="Crea tu primera canción para verla aquí."
                            actionLabel="Crear canción"
                            onAction={() => navigation.navigate('CreateSong')}
                        />
                    }
                />
            )}

            {pickerSongs && <SongCollectionPicker songs={pickerSongs} onClose={() => setPickerSongs(null)}
                onDone={failed => { setPickerSongs(null); if (selecting) setSelected(failed) }} />}
            {!selecting && <TouchableOpacity style={styles.fab} onPress={() => navigation.navigate('CreateSong')} activeOpacity={0.85}>
                <Ionicons name="add" size={28} color={colors.primaryText} />
            </TouchableOpacity>}
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { backgroundColor: colors.surface, paddingTop: 56, paddingBottom: spacing.md, paddingHorizontal: spacing.md, ...shadow.sm },
    title: { fontSize: 26, fontFamily: 'Righteous', color: colors.text, marginBottom: spacing.md },
    searchBar: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
        backgroundColor: colors.background, borderRadius: radius.md,
        paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
        borderWidth: 1, borderColor: colors.border,
    },
    searchInput: { flex: 1, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text, height: 34 },
    list: { flexGrow: 1, padding: spacing.md, paddingBottom: 90 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    empty: { alignItems: 'center', paddingTop: 80, gap: spacing.sm },
    emptyTitle: { fontSize: 17, fontFamily: 'SpaceGroteskMedium', color: colors.textSecondary },
    emptyText: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textMuted, textAlign: 'center' },
    fab: {
        position: 'absolute', bottom: 24, right: 20,
        width: 56, height: 56, borderRadius: radius.full,
        backgroundColor: colors.primaryFill, alignItems: 'center', justifyContent: 'center',
        ...shadow.primary,
    },
    syncBanner:{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        backgroundColor: colors.primaryLight,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    syncInfo: {
        flex: 1,
    },
    syncTitle: {
        fontSize: 14,
        fontFamily: 'SpaceGroteskBold',
        color: colors.text,
    },
    syncMessage: {
        marginTop: 2,
        fontFamily: 'SpaceGrotesk', fontSize: 12,
        color: colors.textSecondary,
    },
    syncButton: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.full,
        backgroundColor: colors.primaryFill,
    },
    syncButtonDisabled: {
        opacity: 0.5,
    },
    syncButtonText: {
        color: colors.primaryText,
        fontSize: 12,
        fontFamily: 'SpaceGroteskBold',
    },
})
