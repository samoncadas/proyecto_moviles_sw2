import { useFeedback } from '../../store/feedbackStore'
import { downloadMissingSongs, isNetworkFailure, loadSongForUser, savedCollectionSongs, visibleCachedSongs } from '../../services/songCache'
import { useState, useEffect, useCallback } from 'react'
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Modal, StyleSheet } from 'react-native'
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { canEditCollection, getCollection, deleteCollection, removeSongFromCollection, assignCollectionToGroup, updateCollection, addSongToCollection } from '../../services/collections'
import { getGroups } from '../../services/groups'
import { getSongs } from '../../services/songs'
import { useAuth } from '../../store/authStore'
import SongCard from '../../components/SongCard'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import {saveOfflineData, getOfflineData, removeOfflineData, getOfflineList } from '../../services/offlineCache' 
import { getPendingCollectionRemovals, enqueueCollectionSongRemoval, enqueueCollectionDeletion, enqueueCollectionSongAddition } from '../../services/offlineCollections'
import NetInfo from '@react-native-community/netinfo'
import { submitReport } from '../../services/moderation'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import EmptyState from '../../components/EmptyState'

export default function CollectionDetail() {
    const { showAlert, showToast } = useFeedback()
    const route = useRoute()
    const { id } = route.params
    const navigation = useNavigation()
    const { user } = useAuth()

    const [collection, setCollection] = useState(null)
    const [downloaded, setDownloaded] = useState(0)
    const [downloading, setDownloading] = useState(false)
    useFocusEffect(useCallback(() => {
        let active = true
        savedCollectionSongs(user?.id, collection?.songs || []).then(saved => {
            if (active) setDownloaded(saved.length)
        })
        return () => { active = false }
    }, [user?.id, collection]))

    const downloadCollection = async () => {
        setDownloading(true)
        try {
            const saved = await downloadMissingSongs(user.id, collection.songs, items => setDownloaded(items.length))
            const byId = new Map(saved.map(song => [String(song.id), song]))
            setSongs(current => {
                const existing = new Map(current.map(song => [String(song.id), song]))
                return collection.songs.map(({ id_song }) => byId.get(String(id_song)) || existing.get(String(id_song))).filter(Boolean)
            })
            if (saved.length < collection.songs.length) {
                showAlert('Descarga parcial', 'Puedes volver a intentar la descarga de las canciones que faltan.')
            }
        } catch (error) {
            if (error.response?.status !== 401) showAlert('Error', 'No se pudo completar la descarga.')
        } finally {
            setDownloading(false)
        }
    }
    const [songs, setSongs] = useState([])
    const [loading, setLoading] = useState(true)
    const [showAddSongModal, setShowAddSongModal] = useState(false)
    const [availableSongs, setAvailableSongs] = useState([])
    const [loadingAvailableSongs, setLoadingAvailableSongs] = useState(false)
    const [addingSongId, setAddingSongId] = useState(null)

    const [showGroupModal, setShowGroupModal] = useState(false)
    const [groups, setGroups] = useState([])
    const [loadingGroups, setLoadingGroups] = useState(false)
    const [assigning, setAssigning] = useState(false)
    const [isOnline, setIsOnline] = useState(true)
    const { colors } = useTheme()
    const styles = createStyles(colors)

    useEffect(() => {
        const unsubscribe = NetInfo.addEventListener((network) => {
            setIsOnline(
                network.isConnected === true &&
                network.isInternetReachable !== false
            )
        })

        return unsubscribe
    }, [])

    useEffect(() => { loadCollection() }, [id])

    const loadCollection = async () => {
        try{
            if (String(id).startsWith('local-collection-')) {
                await loadCachedCollection()
                return
            }
            const res = await getCollection(id)
            const col = res.data.collection || res.data

            const pendingRemovals = await getPendingCollectionRemovals(user?.id,id)
            const pendingSongsIds = new Set(
                pendingRemovals.map((item) => String(item.songId))
            )

            const visibleCollection = {
                ...col,
                songs: (col.songs || []).filter(
                    (item) => !pendingSongsIds.has(String(item.id_song))
                )
            }

            const details = await Promise.all(
                (visibleCollection.songs || []).map(async (item) => {
                    const songId = item.id_song

                    try {
                        return await loadSongForUser(user?.id, songId)
                    } catch (error) {
                        if (error.response?.status === 401) throw error
                        return null
                    }
                })
            )

            const cachedCollection = {
                collection: visibleCollection,
                songs: details.filter(Boolean),
            }

            setCollection(visibleCollection)
            setSongs(cachedCollection.songs)
            await saveOfflineData(user?.id, 'collection', id, cachedCollection)
        } catch (error) {
            if (isNetworkFailure(error)) {
                await loadCachedCollection()
            } else {
                setCollection(null)
                setSongs([])
                if ([403, 404, 410].includes(error.response?.status)) {
                    await removeOfflineData(user?.id, 'collection', id)
                }
                showAlert('Error', 'No se pudo abrir esta colección.')
                navigation.goBack()
            }
        }finally {
            setLoading(false)
        }
    }

    const loadCachedCollection = async () => {
        const cached = await getOfflineData(user?.id, 'collection', id)
        if (!cached) {
            showAlert('Sin conexión', 'Esta colección no está guardada en el dispositivo.')
            navigation.goBack()
            return
        }
        setCollection(cached.collection)
        const available = await savedCollectionSongs(user?.id, cached.collection.songs || [])
        const previous = await visibleCachedSongs(user?.id, cached.songs || [])
        const byId = new Map([...previous, ...available].map(song => [String(song.id), song]))
        setSongs((cached.collection.songs || []).map(item => byId.get(String(item.id_song))).filter(Boolean))
    }

    const openAddSongModal = async () => 
    {
        setShowAddSongModal(true)
        setLoadingAvailableSongs(true)

        try {
            const res = await getSongs()
            const allSongs = Array.isArray(res.data)
                ? res.data
                : res.data?.songs || []

            const existingIds = new Set(
                songs.map((song) => String(song.id))
            )

            setAvailableSongs(
                allSongs.filter((song) => !existingIds.has(String(song.id)))
            )
        } catch (error) {
            if (!isNetworkFailure(error)) {
                setAvailableSongs([])
                return
            }
            const cachedSongs = await visibleCachedSongs(user?.id, await getOfflineList(user?.id, 'song-summary'))
            const existingIds = new Set(
                songs.map((song) => String(song.id))
            )

            setAvailableSongs(
                cachedSongs.filter(
                    (song) => !existingIds.has(String(song.id))
                )
            )
        } finally {
            setLoadingAvailableSongs(false)
        }
    }

    const handleAddSong = async (song) => {
        setAddingSongId(String(song.id))

        try {
            let queuedOffline = false

            try {
                if (String(id).startsWith('local-collection-')) {
                    await enqueueCollectionSongAddition(user?.id, id, song)
                    queuedOffline = true
                } else {
                    await addSongToCollection(id, song.id)
                }
            } catch (error) {
                if (error.response) {
                    showAlert(
                        'Error',
                        error.response.data?.message ||
                            'No se pudo agregar la canción'
                    )
                    return
                }

                try {
                    await enqueueCollectionSongAddition(user?.id, id, song)
                    queuedOffline = true
                } catch {
                    showAlert(
                        'Error',
                        'No se pudo guardar la operación en este dispositivo'
                    )
                    return
                }
            }

            const nextSongs = songs.some(
                (item) => String(item.id) === String(song.id)
            )
                ? songs
                : [...songs, song]

            const currentCollectionSongs = collection?.songs || []
            const alreadyInCollection = currentCollectionSongs.some(
                (item) => String(item.id_song) === String(song.id)
            )

            const nextCollection = {
                ...collection,
                songs: alreadyInCollection
                    ? currentCollectionSongs
                    : [
                        ...currentCollectionSongs,
                        {
                            id_song: song.id,
                            order: currentCollectionSongs.length + 1,
                        },
                    ],
            }

            setSongs(nextSongs)
            setCollection(nextCollection)
            setAvailableSongs((current) =>
                current.filter(
                    (item) => String(item.id) !== String(song.id)
                )
            )

            await saveOfflineData(user?.id, 'collection', id, {
                collection: nextCollection,
                songs: nextSongs,
            })

            showToast(
                queuedOffline ? 'Guardado' : 'Listo',
                queuedOffline
                    ? 'La canción se agregará cuando vuelva la conexión'
                    : 'Canción agregada a la colección'
            )
        } catch {
            showAlert('Error', 'No se pudo guardar la colección en este dispositivo')
        } finally {
            setAddingSongId(null)
        }
    }

    const handleRemoveSong = (songId) => {
        showAlert('Quitar canción', '¿Quitar de esta colección?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Quitar', 
                style: 'destructive', 
                onPress: async () => {
                    const nextSongs = songs.filter(
                        (song) => String(song.id) !== String(songId)
                    )

                    try {
                        await removeSongFromCollection(id, songId)

                        setSongs(nextSongs)
                        setCollection({ ...collection, songs: collection.songs.filter(item => String(item.id_song) !== String(songId)) })
                        await saveOfflineData(user?.id, 'collection', id, {
                            collection: {
                                ...collection,
                                songs: (collection?.songs || []).filter(
                                    (item) =>
                                        String(item.id_song) !== String(songId)
                                )
                            },
                            songs: nextSongs,
                        })
                    } catch (error){
                        if(error.response){
                            showAlert('Error', 'No se pudo quitar la cancion')
                            return
                        }

                        try{
                            await enqueueCollectionSongRemoval(
                                user?.id,
                                id,
                                songId
                            )
                            setSongs(nextSongs)

                            const nextCollection ={
                                ...collection,
                                songs: (collection?.songs || []).filter(
                                    (item) => String(item.id_song) !== String(songId)
                                ),
                            }

                            setCollection(nextCollection)

                            await saveOfflineData(user?.id, 'collection', id, {
                                collection: nextCollection,
                                songs: nextSongs,
                            })
                            
                        }catch{
                            showAlert(
                                'Error',
                                'No se pudo guardar el cambio en este dispositivo'
                            )
                        }
                    }
                }
            },
        ])
    }

    const handleDelete = () => {
        showAlert('Eliminar colección', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar', style: 'destructive', onPress: async () => {

                    if(String(id).startsWith('local-collection-')){
                        try{
                            await enqueueCollectionDeletion(user?.id, id)
                            showAlert('Colección eliminada', 'Se quitó del dispositivo')
                            navigation.goBack()
                        } catch{
                            showAlert('Error', 'No se pudo eliminar la colección local')
                        }

                        return
                    }

                    try { 
                        await deleteCollection(id)
                        await removeOfflineData(user?.id, 'collection', id)
                        await removeOfflineData(user?.id, 'collection-summary', id)
                        navigation.goBack()
                    }catch (error){
                        if(error.response){
                            showAlert('Error', error.response.data?.message || 'No se pudo eliminar'
                            )
                            return
                        }
                        try{
                            await enqueueCollectionDeletion(user?.id, id)
                            showAlert(
                                'Eliminación pendiente',
                                'La colección se elimanará del servidor cuando vuelva la conexión'
                            )
                            navigation.goBack()
                        } catch{
                            showAlert('Error', 'No se pudo guardar la eliminación en este dispositivo')
                        }
                    }

                }
            },
        ])
    }

    const openGroupModal = async () => {
        setShowGroupModal(true)
        setLoadingGroups(true)
        try {
            const res = await getGroups()
            const all = res.data.groups || res.data || []
            // list_groups returns {id, name, permission} — permission is the current user's role
            const eligible = all.filter((g) => g.permission === 'admin' || g.permission === 'editor')
            setGroups(eligible)
        } catch {
            showAlert('Error', 'No se pudieron cargar los grupos')
            setShowGroupModal(false)
        } finally {
            setLoadingGroups(false)
        }
    }

    const handleAssignToGroup = async (groupId) => {
        setAssigning(true)
        try {
            await assignCollectionToGroup(id, groupId)
            setShowGroupModal(false)
            loadCollection()
        } catch {
            showAlert('Error', 'No se pudo asignar la colección al grupo')
        } finally {
            setAssigning(false)
        }
    }

    const handleRemoveFromGroup = () => {
        showAlert('Quitar del grupo', '¿Quitar esta colección del grupo?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Quitar', style: 'destructive', onPress: async () => {
                    try {
                        await updateCollection(id, { id_group: null })
                        loadCollection()
                    } catch { showAlert('Error', 'No se pudo quitar del grupo') }
                }
            },
        ])
    }

    const handleReportCollection = () => {
        showAlert(
            'Denunciar colección',
            'Selecciona el motivo de la denuncia.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Derechos de autor',
                    onPress: async () => {
                        try {
                            await submitReport({
                                targetType: 'collection',
                                targetId: id,
                                reason: 'copyright',
                            })
                            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
                        } catch {
                            showAlert('Error', 'No se pudo enviar la denuncia.')
                        }
                    },
                },
                {
                    text: 'Otro motivo',
                    onPress: async () => {
                        try {
                            await submitReport({
                                targetType: 'collection',
                                targetId: id,
                                reason: 'other',
                            })
                            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
                        } catch {
                            showAlert('Error', 'No se pudo enviar la denuncia.')
                        }
                    },
                },
            ]
        )
    }

    if (loading) return <LoadingSkeleton variant='song' count={4} />

    const isOwner = collection?.id_user === user?.id
    const isGroupCollection = collection?.id_group != null

    const canEdit = canEditCollection(collection, user?.id)
    const canDelete = isGroupCollection ? collection.group_permission === 'admin' : isOwner

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.title} numberOfLines={1}>{collection?.name}</Text>
                {canEdit && (
                    <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={openAddSongModal}
                        accessibilityRole='button'
                        accessibilityLabel='Agregar canciones a la colección'
                    >
                        <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                    </TouchableOpacity>
                )}
                <View style={styles.headerActions}>
                    {!isOwner && isGroupCollection && (
                        <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={handleReportCollection}
                            accessibilityRole="button"
                            accessibilityLabel="Denunciar colección"
                        >
                            <Ionicons name="flag-outline" size={22} color={colors.error} />
                        </TouchableOpacity>
                    )}
                    {isOwner && !isGroupCollection && (
                        <TouchableOpacity style={[styles.iconBtn, !isOnline && styles.disabledAction]} onPress={openGroupModal} disabled={!isOnline}>
                            <Ionicons name="people-circle-outline" size={24} color={colors.primary} />
                        </TouchableOpacity>
                    )}
                    {isOwner && isGroupCollection && canEdit && (
                        <TouchableOpacity style={[styles.iconBtn, !isOnline && styles.disabledAction]} onPress={handleRemoveFromGroup} disabled={!isOnline}>
                            <Ionicons name="people-circle" size={24} color={colors.primary} />
                        </TouchableOpacity>
                    )}
                    {canDelete && (
                        <TouchableOpacity style={styles.iconBtn} onPress={handleDelete}>
                            <Ionicons name="trash-outline" size={22} color={colors.error} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {isGroupCollection && (
                <View style={styles.groupBadgeRow}>
                    <Ionicons name="people" size={14} color={colors.primary} />
                    <Text style={styles.groupBadgeText}>Colección de grupo</Text>
                </View>
            )}

            {collection?.songs?.length > 0 && (
                <View style={styles.groupBadgeRow}>
                    <Text style={styles.groupBadgeText}>{downloaded} de {collection.songs.length} disponibles sin conexión</Text>
                    {downloaded < collection.songs.length && (
                        <TouchableOpacity accessibilityRole="button" disabled={downloading || !isOnline} onPress={downloadCollection}>
                            <Text style={{ color: colors.primary }}>{downloading ? 'Descargando…' : 'Descargar colección'}</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}
            {songs.length > 0 && (
                <TouchableOpacity accessibilityRole="button" style={styles.groupBadgeRow} onPress={() => {
                    const playlist = songs.map(song => song.id)
                    navigation.navigate('SongDetail', { id: playlist[0], collectionId: id, playlist, position: 0 })
                }}>
                    <Ionicons name="play" size={18} color={colors.primary} />
                    <Text style={styles.groupBadgeText}>Iniciar presentación</Text>
                </TouchableOpacity>
            )}
            <FlatList
                data={songs}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                    <View style={styles.songRow}>
                        <View style={{ flex: 1 }}>
                            <SongCard song={item} onPress={() => navigation.navigate('SongDetail', { id: item.id })} />
                        </View>
                        {canEdit && (
                            <TouchableOpacity style={styles.removeBtn} onPress={() => handleRemoveSong(item.id)}>
                                <Ionicons name="remove-circle" size={24} color={colors.error} />
                            </TouchableOpacity>
                        )}
                    </View>
                )}
                contentContainerStyle={styles.list}
                ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
                ListEmptyComponent={
                    <EmptyState
                        icon="musical-notes-outline"
                        title="Esta colección está vacía"
                        message={canEdit ? "Puedes agregar canciones con el botón + de la parte superior." : undefined}
                    />
                }
            />

            {/* Assign to group modal */}
            <Modal visible={showGroupModal} transparent animationType="slide">
                <View style={styles.overlay}>
                    <View style={styles.sheet}>
                        <Text style={styles.sheetTitle}>Agregar a grupo</Text>
                        {loadingGroups ? (
                            <ActivityIndicator size="large" color={colors.primary} style={{ paddingVertical: spacing.lg }} />
                        ) : groups.length === 0 ? (
                            <View style={styles.emptyModal}>
                                <Ionicons name="people-outline" size={40} color={colors.border} />
                                <Text style={styles.emptyModalText}>No tienes grupos donde seas admin o editor</Text>
                            </View>
                        ) : (
                            <FlatList
                                data={groups}
                                keyExtractor={(item) => String(item.id)}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={[styles.groupOption, assigning && styles.disabledAction]}
                                        onPress={() => handleAssignToGroup(item.id)}
                                        disabled={assigning}
                                        activeOpacity={0.7}
                                    >
                                        <View style={styles.groupOptionIcon}>
                                            <Ionicons name="people" size={18} color={colors.primary} />
                                        </View>
                                        <Text style={styles.groupOptionText} numberOfLines={1}>{item.name}</Text>
                                        {assigning ? (
                                            <ActivityIndicator size="small" color={colors.primary} />
                                        ) : (
                                            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                                        )}
                                    </TouchableOpacity>
                                )}
                                ItemSeparatorComponent={() => <View style={styles.groupSeparator} />}
                                style={styles.groupList}
                            />
                        )}
                        <TouchableOpacity style={styles.btnCancel} onPress={() => setShowGroupModal(false)}>
                            <Text style={styles.btnCancelText}>Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={showAddSongModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowAddSongModal(false)}
            >
                <View style={styles.overlay}>
                    <View style={styles.sheet}>
                        <Text style={styles.sheetTitle}>Agregar canciones</Text>

                        {loadingAvailableSongs ? (
                            <ActivityIndicator
                                size="large"
                                color={colors.primary}
                                style={{ paddingVertical: spacing.lg }}
                            />
                        ) : availableSongs.length === 0 ? (
                            <View style={styles.emptyModal}>
                                <Ionicons
                                    name="musical-notes-outline"
                                    size={40}
                                    color={colors.border}
                                />
                                <Text style={styles.emptyModalText}>
                                    No hay más canciones disponibles para agregar
                                </Text>
                            </View>
                        ) : (
                            <FlatList
                                data={availableSongs}
                                keyExtractor={(item) => String(item.id)}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={[
                                            styles.groupOption,
                                            addingSongId && styles.disabledAction,
                                        ]}
                                        onPress={() => handleAddSong(item)}
                                        disabled={addingSongId !== null}
                                        activeOpacity={0.7}
                                    >
                                        <View style={styles.groupOptionIcon}>
                                            <Ionicons
                                                name="musical-note"
                                                size={18}
                                                color={colors.primary}
                                            />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={styles.groupOptionText}
                                                numberOfLines={1}
                                            >
                                                {item.name}
                                            </Text>
                                            <Text
                                                style={styles.songAuthors}
                                                numberOfLines={1}
                                            >
                                                {item.authors?.map((author) => author.name).join(', ') ||
                                                    'Sin autor'}
                                            </Text>
                                        </View>

                                        {addingSongId === String(item.id) ? (
                                            <ActivityIndicator
                                                size="small"
                                                color={colors.primary}
                                            />
                                        ) : (
                                            <Ionicons
                                                name="add"
                                                size={20}
                                                color={colors.primary}
                                            />
                                        )}
                                    </TouchableOpacity>
                                )}
                                ItemSeparatorComponent={() => (
                                    <View style={styles.groupSeparator} />
                                )}
                                style={styles.groupList}
                            />
                        )}

                        <TouchableOpacity
                            style={styles.btnCancel}
                            onPress={() => setShowAddSongModal(false)}
                        >
                            <Text style={styles.btnCancelText}>Cerrar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
    header: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
        paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md,
        borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm,
    },
    iconBtn: { padding: spacing.xs },
    title: { flex: 1, fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    groupBadgeRow: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
        backgroundColor: colors.primaryLight,
    },
    groupBadgeText: { fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.primary },
    list: { flexGrow: 1, padding: spacing.md, paddingBottom: 40 },
    songRow: { flexDirection: 'row', alignItems: 'center' },
    removeBtn: { padding: spacing.sm },
    empty: { alignItems: 'center', paddingTop: 80, gap: spacing.sm },
    emptyTitle: { fontSize: 17, fontFamily: 'SpaceGroteskMedium', color: colors.textSecondary },
    emptyText: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textMuted, textAlign: 'center' },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
        backgroundColor: colors.surface, borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md,
        maxHeight: '70%',
    },
    sheetTitle: { fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    groupList: { flexGrow: 0 },
    groupOption: {
        flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.md,
    },
    groupOptionIcon: {
        width: 36, height: 36, borderRadius: radius.full,
        backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    },
    groupOptionText: { flex: 1, fontSize: 15, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    groupSeparator: { height: 1, backgroundColor: colors.border },
    emptyModal: { alignItems: 'center', paddingVertical: spacing.lg, gap: spacing.sm },
    emptyModalText: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textMuted, textAlign: 'center' },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.textSecondary },
    disabledAction: {
        opacity: 0.45,
    },
    songAuthors: {
        fontFamily: 'SpaceGrotesk', fontSize: 12,
        color: colors.textSecondary,
        marginTop: 2,
    }
})
