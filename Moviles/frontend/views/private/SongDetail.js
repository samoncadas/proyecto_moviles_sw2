import { useFeedback } from '../../store/feedbackStore'
import { getOfflineData } from '../../services/offlineCache'
import { forgetSong, isNetworkFailure, loadSongForUser } from '../../services/songCache'
import { useState, useEffect, useRef, useMemo } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Modal, StyleSheet,
} from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { deleteSong } from '../../services/songs'
import { NOTES, getSemitones, transposeLyrics } from '../../services/transpose'
import { canEditCollection, getCollections, addSongToCollection } from '../../services/collections'
import ChordProViewer from '../../components/ChordProViewer'
import { useAuth } from '../../store/authStore'
import { useAccessibility } from '../../store/accessibilityStore'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import {
    saveOfflineData,
    getOfflineList
} from '../../services/offlineCache'
import { enqueueOfflineSongDelete } from '../../services/offlineSongs'
import {enqueueCollectionSongAddition} from '../../services/offlineCollections'
import { submitReport } from '../../services/moderation'
import LoadingSkeleton from '../../components/LoadingSkeleton'

const getSectionKey = (section, index) =>
    section.id ?? `${section.title}-${index}`

const getSectionShortLabel = (section) => {
    const title = section.title || section.type || ''
    const number = title.match(/\d+/)?.[0] || ''
    const type = (section.type || title.replace(/\s*\d+$/, '')).trim().toLowerCase()
    const abbreviations = {
        intro: 'I',
        verso: 'V',
        'pre-coro': 'PC',
        coro: 'C',
        puente: 'P',
        outro: 'O',
    }
    const prefix = abbreviations[type] || type.slice(0, 2).toUpperCase()

    return `${prefix}${number}`
}

export default function SongDetail() {
    const { showAlert, showToast } = useFeedback()
    const route = useRoute()
    const { id, collectionId, playlist, position = 0 } = route.params
    const { user } = useAuth()
    const { fontScale } = useAccessibility()
    const navigation = useNavigation()
    const [song, setSong] = useState(null)
    const [loading, setLoading] = useState(true)
    const [currentTone, setCurrentTone] = useState(null)
    const [showTranspose, setShowTranspose] = useState(false)
    const [collections, setCollections] = useState([])
    const [showAddToCollection, setShowAddToCollection] = useState(false)
    const [activeSectionKey, setActiveSectionKey] = useState(null)
    const [autoScroll, setAutoScroll] = useState(false)
    const [autoScrollSpeed, setAutoScrollSpeed] = useState(1)
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const lyricsScrollRef = useRef(null)
    const sectionPositions = useRef({})
    const currentScrollY = useRef(0)

    useEffect(() => {
        if (!autoScroll) return

        const timer = setInterval(() => {
            lyricsScrollRef.current?.scrollTo({
                y: currentScrollY.current + autoScrollSpeed,
                animated: false
            })
        }, 50)

        return () => clearInterval(timer)
    }, [autoScroll, autoScrollSpeed])

    useEffect(() => {
        setAutoScroll(false)
        currentScrollY.current = 0
        sectionPositions.current = {}
        setActiveSectionKey(null)
        loadSong()
    }, [id])

    const deleteCurrentSong = async() => {
        if(String(id).startsWith('local-')){
            try{
                await enqueueOfflineSongDelete(user?.id,id)
                showToast('Borrador eliminado', 'Se quitó del dispositivo')
                navigation.goBack()
            }catch{
                showAlert('Error', 'No se pudo eliminar el borrador')
            }
            return
        }

        try{
            await deleteSong(id)
            await forgetSong(user?.id, id)
            navigation.goBack()
        } catch(error){
            if(error.response){
                showAlert(
                    'Error',
                    error.response.data?.message || 'No se pudo eliminar la cancion'
                )
                return
            }

            try{
                await enqueueOfflineSongDelete(user?.id, id)
                showAlert(
                    'Eliminación pendiente',
                    'La canción se eliminará del servidor cuando vuelva la conexión'
                )
                navigation.goBack()
            } catch{
                showAlert('Error', 'No se pudo guardar la elimnación offline')
            }
        }
    }

    const loadSong = async () => {
        try {
            const loaded = await loadSongForUser(user?.id, id)
            if (!loaded) throw new Error('Esta canción no está guardada en el dispositivo.')
            setSong(loaded)
            const saved = playlist && await getOfflineData(user?.id, 'presentation-tone', collectionId + ':' + id)
            setCurrentTone(getSemitones(loaded.tone, saved) !== null ? saved : loaded.tone)
        } catch (error) {
            setSong(null)
            showAlert('Canción no disponible', error.response?.data?.message ||
                (error.response ? 'No se puede abrir esta canción.' : error.message))
            navigation.goBack()
        } finally {
            setLoading(false)
        }
    }

    const handleTranspose = (targetTone) => {
        if (!song || targetTone === currentTone) return

        const semitones = getSemitones(currentTone, targetTone)

        if (semitones === null) {
            showAlert('Error', 'La tonalidad seleccionada no es válida')
            return
        }

        setCurrentTone(targetTone)
        if (playlist) {
            saveOfflineData(user.id, 'presentation-tone', collectionId + ':' + id, targetTone)
                .catch(() => showAlert('Tonalidad', 'No se pudo guardar la tonalidad en este dispositivo.'))
        }
    }

    const handleDelete = () => {
        showAlert('Eliminar', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Eliminar', style: 'destructive', onPress: deleteCurrentSong},
        ])
    }

    const sendSongReport = async (reason) => {
        try{
            await submitReport({
                targetType: 'song',
                targetId: id,
                reason,
            })
            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
        } catch {
            showAlert('Error', 'No se pudo enviar la denuncia.')
        }
    }

    const handleReportSong = () => {
        showAlert(
            'Denunciar canción',
            'Selecciona el motivo de la denuncia',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Derechos de autor',
                    onPress: () => sendSongReport('copyright'),
                },
                {
                    text: 'Otro motivo',
                    onPress: () => sendSongReport('other')
                }
            ]
        )
    }

    const openCollections = async () => {
        try {
            const res = await getCollections()
            const list = res.data.collections || res.data || []
            setCollections(list.filter(collection => canEditCollection(collection, user?.id)))

            await Promise.all(
                list.map((collection) =>
                    saveOfflineData(
                        user?.id,
                        'collection-summary',
                        collection._id || collection.id,
                        collection
                    )
                )
            )
        } catch (error) {
            const cached = isNetworkFailure(error) ? await getOfflineList(user?.id, 'collection-summary') : []
            setCollections(cached.filter(collection => canEditCollection(collection, user?.id)))
        }

        setShowAddToCollection(true)
    }

    const handleAddToCollection = async (collectionId) => {
        try {
            await addSongToCollection(collectionId, song.id)
            showToast('Listo', 'Canción agregada')
            setShowAddToCollection(false)
        } catch (error) {
            if (error.response) {
                showAlert(
                    'Error',
                    error.response.data?.message || 'No se pudo agregar la canción'
                )
                return
            }

            try {
                await enqueueCollectionSongAddition(
                    user?.id,
                    collectionId,
                    song
                )
                showToast(
                    'Guardado',
                    'La canción se agregará a la colección cuando vuelva la conexión'
                )
                setShowAddToCollection(false)
            } catch {
                showAlert(
                    'Error',
                    'No se pudo guardar la operación en este dispositivo'
                )
            }
        }
    }

    const semitones = getSemitones(song?.tone, currentTone)
    const transposed = semitones !== null && currentTone !== song?.tone
    const visibleSections = useMemo(() => (song?.sections || []).map(section =>
        transposed ? { ...section, lyric: transposeLyrics(section.lyric || '', semitones, currentTone.includes('b')) } : section
    ), [song, transposed, semitones, currentTone])
    const transposedLyric = useMemo(() => transposed && !visibleSections.length
        ? transposeLyrics(song.lyric || '', semitones, currentTone.includes('b')) : null,
    [song, transposed, visibleSections, semitones, currentTone])

    if (loading) return <LoadingSkeleton variant='song' count={4} />

    if (!song) return null

    const isOwner = song?.id_user === user?.id
    const canNavigateSections = transposedLyric === null && visibleSections.length > 0

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.headerInfo}>
                    <Text style={styles.songTitle} numberOfLines={1}>{song.name}</Text>
                    <Text style={styles.songAuthors} numberOfLines={1}>
                        {song.authors?.map((a) => a.name).join(', ') || 'Sin autor'}
                    </Text>
                </View>
                {!playlist && <View style={styles.headerActions}>
                    <TouchableOpacity style={styles.iconBtn} onPress={openCollections}>
                        <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                    </TouchableOpacity>
                    {!isOwner && (
                        <TouchableOpacity
                            style={styles.iconBtn}
                            onPress={handleReportSong}
                            accessibilityRole="button"
                            accessibilityLabel="Denunciar canción"
                        >
                            <Ionicons
                                name="flag-outline"
                                size={22}
                                color={colors.error}
                            />
                        </TouchableOpacity>
                    )}
                    {isOwner && <>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('EditSong', { id })}>
                            <Ionicons name="pencil-outline" size={22} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.iconBtn} onPress={handleDelete}>
                            <Ionicons name="trash-outline" size={22} color={colors.error} />
                        </TouchableOpacity>
                    </>}
                </View>}
            </View>

            {playlist && (
                <View style={[styles.headerActions, { justifyContent: 'space-between', paddingHorizontal: spacing.md }]}>
                    {[-1, 0, 1].map(offset => {
                        if (!offset) return <Text key="position" style={{ color: colors.text }}>{position + 1} de {playlist.length}</Text>
                        const next = position + offset
                        const disabled = next < 0 || next >= playlist.length
                        return <TouchableOpacity key={offset} accessibilityRole="button" disabled={disabled}
                            style={{ padding: spacing.sm, opacity: disabled ? 0.35 : 1 }}
                            onPress={() => navigation.replace('SongDetail', { id: playlist[next], collectionId, playlist, position: next })}>
                            <Text style={{ color: colors.primary }}>{offset < 0 ? 'Anterior' : 'Siguiente'}</Text>
                        </TouchableOpacity>
                    })}
                </View>
            )}

            <TouchableOpacity style={styles.transposeBar} onPress={() => setShowTranspose(!showTranspose)} activeOpacity={0.8}>
                <View style={styles.toneChip}>
                    <Ionicons name="musical-note" size={14} color={colors.primary} />
                    <Text style={styles.toneText}>{currentTone}</Text>
                </View>
                <Text style={styles.transposeLabel}>Transponer</Text>
                <Ionicons name={showTranspose ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
            </TouchableOpacity>

            {showTranspose && (
                <View style={styles.notePicker}>
                    {NOTES.map((note) => (
                        <TouchableOpacity
                            key={note}
                            style={[
                                styles.noteChip,
                                currentTone === note && styles.noteChipActive,
                            ]}
                            onPress={() => handleTranspose(note)}
                        >
                            <Text
                                style={[
                                    styles.noteChipText,
                                    currentTone === note && styles.noteChipTextActive,
                                ]}
                            >
                                {note}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {canNavigateSections && (
                <View style={styles.sectionNavigator}>
                    <Text style={styles.sectionNavigatorTitle}>ESTRUCTURA</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.sectionNavContent}
                    >
                        {visibleSections.map((section, index) => {
                            const key = getSectionKey(section, index)
                            const isActive = activeSectionKey
                                ? activeSectionKey === key
                                : index === 0

                            return (
                                <TouchableOpacity
                                    key={key}
                                    style={[
                                        styles.sectionNavButton,
                                        isActive && styles.sectionNavButtonActive,
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Ir a ${section.title}`}
                                    accessibilityState={{ selected: isActive }}
                                    onPress={() => {
                                        const y = sectionPositions.current[key]

                                        if (typeof y === 'number') {
                                            setActiveSectionKey(key)
                                            lyricsScrollRef.current?.scrollTo({
                                                y,
                                                animated: true,
                                            })
                                        }
                                    }}
                                >
                                    <Text
                                        style={[
                                            styles.sectionNavText,
                                            isActive && styles.sectionNavTextActive,
                                        ]}
                                    >
                                        {getSectionShortLabel(section)}
                                    </Text>
                                </TouchableOpacity>
                            )
                        })}
                    </ScrollView>
                </View>
            )}

            <View style={styles.autoScrollBar}>
                <TouchableOpacity
                    style={[
                        styles.autoScrollButton,
                        autoScroll && styles.autoScrollButtonActive,
                    ]}
                    onPress={() => setAutoScroll((current) => !current)}
                    accessibilityRole="button"
                    accessibilityLabel={autoScroll ? 'Pausar desplazamiento automático': 'Iniciar desplazamiento automático'}
                >
                    <Ionicons
                        name={autoScroll ? 'pause' : 'play'}
                        size={16}
                        color={autoScroll ? colors.primaryText : colors.primary}
                    />
                    <Text
                        style={[
                            styles.autoScrollButtonText,
                            autoScroll && styles.autoScrollButtonTextActive,
                        ]}
                    >
                        {autoScroll ? 'Pausar' : 'Autoscroll'}
                    </Text>
                </TouchableOpacity>

                <View style={styles.autoScrollSpeedControls}>
                    <TouchableOpacity
                        style={[
                            styles.autoScrollSpeedButton,
                            autoScrollSpeed === 1 && styles.autoScrollSpeedButtonDisabled,
                        ]}
                        onPress={() => setAutoScrollSpeed((speed) => Math.max(1, speed - 1))}
                        disabled={autoScrollSpeed === 1}
                        accessibilityRole="button"
                        accessibilityLabel="Disminuir velocidad"
                    >
                        <Ionicons name="remove" size={18} color={colors.primary} />
                    </TouchableOpacity>

                    <Text style={styles.autoScrollSpeedText}>
                        Nivel {autoScrollSpeed}
                    </Text>

                    <TouchableOpacity
                        style={[
                            styles.autoScrollSpeedButton,
                            autoScrollSpeed === 5 && styles.autoScrollSpeedButtonDisabled,
                        ]}
                        onPress={() => setAutoScrollSpeed((speed) => Math.min(5, speed + 1))}
                        disabled={autoScrollSpeed === 5}
                        accessibilityRole='button'
                        accessibilityLabel='Aumentar velocidad'
                    >
                        <Ionicons name="add" size={18} color={colors.primary} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                ref={lyricsScrollRef}
                style={styles.lyricsScroll}
                contentContainerStyle={styles.lyricsContent}
                scrollEventThrottle={16}
                onScroll={({ nativeEvent }) => {
                    currentScrollY.current = nativeEvent.contentOffset.y

                    const reachedBottom =
                        nativeEvent.layoutMeasurement.height + nativeEvent.contentOffset.y >=
                        nativeEvent.contentSize.height - 1
                    
                    if(reachedBottom && autoScroll){
                        setAutoScroll(false)
                    }

                    if(!visibleSections.length) return

                    const currentY = nativeEvent.contentOffset.y + 72
                    let currentSection = visibleSections[0]
                    let currentIndex = 0

                    visibleSections.forEach((section, index) => {
                        const key = getSectionKey(section, index)
                        const position = sectionPositions.current[key]

                        if (typeof position === 'number' && position <= currentY) {
                            currentSection = section
                            currentIndex = index
                        }
                    })

                    const key = getSectionKey(currentSection, currentIndex)
                    if (key !== activeSectionKey) setActiveSectionKey(key)
                }}
            >
                {transposedLyric !== null ? (
                    <ChordProViewer
                        lyrics={transposedLyric}
                        fontScale={fontScale}
                    />
                ) : visibleSections.length > 0 ? (
                    visibleSections.map((section, index) => {
                        const sectionKey = getSectionKey(section, index)

                        return (
                            <View
                                key={sectionKey}
                                style={styles.songSection}
                                onLayout={({ nativeEvent }) => {
                                    sectionPositions.current[sectionKey] =
                                        nativeEvent.layout.y
                                }}
                            >
                                <Text style={styles.sectionTitle}>
                                    {section.title}
                                </Text>
                                <ChordProViewer
                                    lyrics={section.lyric}
                                    fontScale={fontScale}
                                />
                            </View>
                        )
                    })
                ) : (
                    <ChordProViewer
                    lyrics={song?.lyric}
                    fontScale={fontScale}
                    />
                )}
            </ScrollView>

            <Modal visible={showAddToCollection} transparent animationType="slide">
                <View style={styles.overlay}>
                    <View style={styles.sheet}>
                        <Text style={styles.sheetTitle}>Agregar a colección</Text>
                        <ScrollView style={{ maxHeight: 300 }}>
                            {collections.length === 0
                                ? <Text style={styles.emptyText}>No tienes colecciones</Text>
                                : collections.map((col) => (
                                    <TouchableOpacity key={col._id || col.id} style={styles.colRow} onPress={() => handleAddToCollection(col._id || col.id)}>
                                        <Ionicons name="albums-outline" size={18} color={colors.primary} />
                                        <Text style={styles.colName}>{col.name}</Text>
                                    </TouchableOpacity>
                                ))
                            }
                        </ScrollView>
                        <TouchableOpacity style={styles.btnCancel} onPress={() => setShowAddToCollection(false)}>
                            <Text style={styles.btnCancelText}>Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
    header: { flexDirection: 'row', alignItems: 'center', paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
    backBtn: { padding: spacing.xs },
    headerInfo: { flex: 1 },
    songTitle: { fontSize: 17, fontFamily: 'Righteous', color: colors.text },
    songAuthors: { fontFamily: 'SpaceGrotesk', fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    headerActions: { flexDirection: 'row', gap: spacing.xs },
    iconBtn: { padding: spacing.xs },
    transposeBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLight, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
    toneChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.surface, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 3 },
    toneText: { fontSize: 13, fontFamily: 'SpaceGroteskBold', color: colors.primary },
    transposeLabel: { flex: 1, fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.primary },
    notePicker: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    noteChip: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 4 },
    noteChipActive: { backgroundColor: colors.primaryFill, borderColor: colors.primary },
    noteChipText: { fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.textSecondary },
    noteChipTextActive: { color: colors.primaryText },
    lyricsScroll: { flex: 1 },
    lyricsContent: { padding: spacing.md, paddingBottom: spacing.xxl },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
    sheetTitle: { fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    emptyText: { textAlign: 'center', color: colors.textMuted, paddingVertical: spacing.lg },
    colRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    colName: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.textSecondary },
    songSection: { marginBottom: spacing.lg },
    sectionTitle: {
        borderLeftWidth: 3, borderLeftColor: colors.sectionAccent, paddingLeft: spacing.sm,
        fontSize: 16,
        fontFamily: 'SpaceGroteskBold',
        color: colors.sectionHeading,
        marginBottom: spacing.sm,
    },
    sectionNavigator: {
        backgroundColor: colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        paddingTop: spacing.sm,
        paddingBottom: spacing.sm,
    },
    sectionNavigatorTitle: {
        marginHorizontal: spacing.md,
        marginBottom: spacing.xs,
        color: colors.textMuted,
        fontSize: 10,
        fontFamily: 'SpaceGroteskBold',
        letterSpacing: 1,
    },
    sectionNavContent: {
        flexDirection: 'row',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
    },
    sectionNavButton: {
        minWidth: 42,
        height: 36,
        justifyContent: 'center',
        paddingHorizontal: spacing.sm,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.full,
        backgroundColor: colors.background,
    },
    sectionNavButtonActive: {
        backgroundColor: colors.primaryFill,
        borderColor: colors.primary,
    },
    sectionNavText: {
        color: colors.textSecondary,
        fontSize: 12,
        fontFamily: 'SpaceGroteskBold',
    },
    sectionNavTextActive: { color: colors.primaryText },

    autoScrollBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
    },
    autoScrollButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: colors.primary,
    },
    autoScrollButtonActive: {
        backgroundColor: colors.primaryFill,
    },
    autoScrollButtonText: {
        color: colors.primary,
        fontSize: 13,
        fontFamily: 'SpaceGroteskMedium',
    },
    autoScrollButtonTextActive: {
        color: colors.primaryText,
    },
    autoScrollSpeedControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    autoScrollSpeedButton: {
        width: 32,
        height: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
    },
    autoScrollSpeedButtonDisabled: {
        opacity: 0.4,
    },
    autoScrollSpeedText: {
        minWidth: 54,
        textAlign: 'center',
        color: colors.textSecondary,
        fontSize: 12,
        fontFamily: 'SpaceGroteskMedium',
    },
})