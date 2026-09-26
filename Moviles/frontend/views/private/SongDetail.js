import { useState, useEffect } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, Alert,
    ActivityIndicator, Modal, StyleSheet,
} from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getSong, deleteSong } from '../../services/songs'
import { NOTES, getSemitones, transposeLyrics } from '../../services/transpose'
import { getCollections, addSongToCollection } from '../../services/collections'
import ChordProViewer from '../../components/ChordProViewer'
import { useAuth } from '../../store/authStore'
import { useAccessibility } from '../../store/accessibilityStore'
import { colors, spacing, radius, shadow } from '../../styles/theme'
import {
    saveOfflineData,
    getOfflineData
} from '../../services/offlineCache'
import {
    enqueueOfflineSongDelete
} from '../../services/offlineSongs'
import {
    removeOfflineData
} from '../../services/offlineCache'


export default function SongDetail() {
    const route = useRoute()
    const { id } = route.params
    const { user } = useAuth()
    const { fontScale } = useAccessibility()
    const navigation = useNavigation()
    const [song, setSong] = useState(null)
    const [loading, setLoading] = useState(true)
    const [transposedLyric, setTransposedLyric] = useState(null)
    const [currentTone, setCurrentTone] = useState(null)
    const [showTranspose, setShowTranspose] = useState(false)
    const [collections, setCollections] = useState([])
    const [showAddToCollection, setShowAddToCollection] = useState(false)
    const [transposedSections, setTransposedSections] = useState(null)

    useEffect(() => { loadSong() }, [id])

    const deleteCurrentSong = async() => {
        try{
            const result = await enqueueOfflineSongDelete(user?.id,id)

            if(result === 'local-draft'){
                Alert.alert('Borrador eliminado', 'Se quitó del dispositivo')
            } else if(result === 'queued'){
                Alert.alert(
                    'Eliminacion pendiente',
                    'La canción se eliminará del servdor cuando vuelva la conexión'
                )
            }
            navigation.goBack()
        }catch (error) {
            try{
                await deleteSong(id)
                await removeOfflineData(user?.id, 'song', id)
                await removeOfflineData(user?.id, 'song-summary', id)
            } catch (deleteError) {
                if (deleteError.response) {
                    Alert.alert(
                        'Error',
                        deleteError.response.data?.message || 'No se pudo eliminar la canción'
                    )

                    return
                }

                try{
                    const result = await enqueueOfflineSongDelete(user?.id, id)

                    if(result === 'queued') {
                        Alert.alert(
                            'Eliminacion pendiente',
                            'La canción se eliminará del servidor cuando vuelva la conexión'
                        )
                        navigation.goBack
                    }
                }catch{
                    Alert.alert('Error', 'No se pudo guardar la eliminación offline')
                }
            }
        }
    }

    const loadSong = async () => {
        try {
            const res = await getSong(id)
            setSong(res.data)
            setCurrentTone(res.data.tone)
            await saveOfflineData(user?.id, 'song', id, res.data)
        } catch {
            const cachedSong = await getOfflineData(user?.id, 'song', id)

            if (cachedSong) {
                setSong(cachedSong)
                setCurrentTone(cachedSong.tone)
            } else {
                Alert.alert('Sin conexión', 'Esta canción no se ha guardado en el dispositivo')
                navigation.goBack()
            }
        } finally {
            setLoading(false)
        }
    }

    const handleTranspose = (targetTone) => {
        if (!song || targetTone === currentTone) return

        const semitones = getSemitones(currentTone, targetTone)

        if (semitones === null) {
            Alert.alert('Error', 'La tonalidad seleccionada no es válida')
            return
        }

        const preferFlats = targetTone.includes('b')

        if (song.sections?.length) {
            const sectionsToTranspose = transposedSections || song.sections

            setTransposedSections(sectionsToTranspose.map((section) => ({
                ...section,
                lyric: transposeLyrics(section.lyric || '', semitones, preferFlats),
            })))
        } else {
            const lyricToTranspose = transposedLyric ?? song.lyric ?? ''
            setTransposedLyric(
                transposeLyrics(lyricToTranspose, semitones, preferFlats)
            )
        }

        setCurrentTone(targetTone)
    }

    const handleDelete = () => {
        Alert.alert('Eliminar', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Eliminar', style: 'destructive', onPress: deleteCurrentSong},
        ])
    }

    const openCollections = async () => {
        try { const res = await getCollections(); setCollections(res.data.collections || res.data) } catch {}
        setShowAddToCollection(true)
    }

    const handleAddToCollection = async (colId) => {
        try { await addSongToCollection(colId, song.id); Alert.alert('Listo', 'Canción agregada'); setShowAddToCollection(false) }
        catch (e) { Alert.alert('Error', e.response?.data?.message || 'Error al agregar') }
    }

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>

    const isOwner = song?.id_user === user?.id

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
                <View style={styles.headerActions}>
                    <TouchableOpacity style={styles.iconBtn} onPress={openCollections}>
                        <Ionicons name="add-circle-outline" size={22} color={colors.primary} />
                    </TouchableOpacity>
                    {isOwner && <>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate('EditSong', { id })}>
                            <Ionicons name="pencil-outline" size={22} color={colors.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.iconBtn} onPress={handleDelete}>
                            <Ionicons name="trash-outline" size={22} color={colors.error} />
                        </TouchableOpacity>
                    </>}
                </View>
            </View>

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

            <ScrollView style={styles.lyricsScroll} contentContainerStyle={styles.lyricsContent}>
                {transposedLyric !== null ? (
                    <ChordProViewer
                        lyrics={transposedLyric}
                        fontScale={fontScale}
                    />
                ) : (transposedSections || song?.sections)?.length ? (
                    (transposedSections || song.sections).map((section) => (
                        <View key={section.id} style={styles.songSection}>
                            <Text style={styles.sectionTitle}>{section.title}</Text>
                            <ChordProViewer
                                lyrics={section.lyric}
                                fontScale={fontScale}
                            />
                        </View>
                    ))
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

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.white },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
    header: { flexDirection: 'row', alignItems: 'center', paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
    backBtn: { padding: spacing.xs },
    headerInfo: { flex: 1 },
    songTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
    songAuthors: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    headerActions: { flexDirection: 'row', gap: spacing.xs },
    iconBtn: { padding: spacing.xs },
    transposeBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primaryLight, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
    toneChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.white, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 3 },
    toneText: { fontSize: 13, fontWeight: '700', color: colors.primary },
    transposeLabel: { flex: 1, fontSize: 13, fontWeight: '600', color: colors.primary },
    notePicker: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    noteChip: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 4 },
    noteChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    noteChipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    noteChipTextActive: { color: colors.white },
    lyricsScroll: { flex: 1 },
    lyricsContent: { padding: spacing.md, paddingBottom: spacing.xxl },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
    sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
    emptyText: { textAlign: 'center', color: colors.textMuted, paddingVertical: spacing.lg },
    colRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    colName: { fontSize: 15, color: colors.text },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontSize: 15, color: colors.textSecondary },
    songSection: { marginBottom: spacing.lg },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.primary,
        marginBottom: spacing.sm,
},
})
