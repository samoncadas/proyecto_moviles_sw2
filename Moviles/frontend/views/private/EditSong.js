import { useState, useEffect } from 'react'
import { View, Text, TextInput, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Modal, FlatList, StyleSheet, KeyboardAvoidingView } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getSong, updateSong, getAuthors, createAuthor } from '../../services/songs'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import {useAccessibility} from '../../store/accessibilityStore'
import SongSectionEditor from '../../components/SongSectionsEditor'
import { useAuth } from '../../store/authStore'
import {
    getOfflineData,
    saveOfflineData,
    getOfflineList
} from '../../services/offlineCache'
import { updateOfflinePendingSong, enqueueOfflineSongUpdate } from '../../services/offlineSongs'
import {enqueueOfflineAuthor, resolveAuthorId} from '../../services/offlineAuthors'
import { useOfflineSync } from '../../store/offlineSyncStore'

const TONES = ['C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B']

export default function EditSong() {
    const {fontScale} = useAccessibility()
    const route = useRoute()
    const { id } = route.params
    const navigation = useNavigation()
    const [name, setName] = useState('')
    const [sections, setSections] = useState([])
    const [tone, setTone] = useState('C')
    const [selectedAuthors, setSelectedAuthors] = useState([])
    const [authors, setAuthors] = useState([])
    const [newAuthor, setNewAuthor] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [showTone, setShowTone] = useState(false)
    const [showAuthors, setShowAuthors] = useState(false)
    const {user} = useAuth()
    const { retrySync } = useOfflineSync()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    useEffect(() => {
        const loadSong = async () => {
            try {
                let song

                if (String(id).startsWith('local-')) {
                    song = await getOfflineData(user?.id, 'song', id)
                } else {
                    try {
                        const response = await getSong(id)
                        song = response.data
                        await saveOfflineData(user?.id, 'song', id, song)
                    } catch {
                        song = await getOfflineData(user?.id, 'song', id)
                    }
                }

                if (!song) {
                    throw new Error('La canción no está guardada en este dispositivo')
                }

                let authorsList

                try{
                    const authorsResponse = await getAuthors()
                    authorsList = Array.isArray(authorsResponse.data)
                        ? authorsResponse.data
                        : authorsResponse.data.authors || []
                    
                    await Promise.all(
                        authorsList.map((author) =>
                            saveOfflineData(user?.id, 'author', author.id, author)
                        )
                    )
                } catch{
                    authorsList = await getOfflineList(user?.id, 'author')
                }

                setName(song.name || '')
                setSections(
                    Array.isArray(song.sections) && song.sections.length > 0
                        ? song.sections
                        : [{
                            id: `legacy-${song.id}`,
                            type:'Letra',
                            title: 'Letra',
                            lyric: song.lyric || ''
                        }]
                )

                setTone(song.tone || 'C')
                setSelectedAuthors(song.authors || [])
                setAuthors(authorsList)

            } catch {
                Alert.alert('Error', 'No se pudo cargar la canción guardada')
                navigation.goBack()
            } finally {
                setLoading(false)
            }
        }

        loadSong()
    }, [id, user?.id])

    const handleAddAuthor = async () => {
        const authorName = newAuthor.trim()
        if (!authorName) return

        try {
            const response = await createAuthor(authorName)
            const author = response.data.author

            await saveOfflineData(user?.id, 'author', author.id, author)

            setAuthors((current) =>
                current.some((item) => item.id === author.id)
                    ? current
                    : [...current, author]
            )
            setSelectedAuthors((current) =>
                current.some((item) => item.id === author.id)
                    ? current
                    : [...current, author]
            )
        } catch (error) {
            if (error.response) {
                Alert.alert(
                    'Error',
                    error.response.data?.message || 'No se pudo crear el autor'
                )
                return
            }

            try {
                const localAuthor = await enqueueOfflineAuthor(
                    user?.id,
                    authorName
                )

                setAuthors((current) => [...current, localAuthor])
                setSelectedAuthors((current) => [...current, localAuthor])
                retrySync()

                Alert.alert(
                    'Autor guardado',
                    'Se sincronizará junto con la canción cuando vuelva la conexión.'
                )
            } catch {
                Alert.alert(
                    'Error',
                    'No se pudo guardar el autor en este dispositivo'
                )
            }
        } finally {
            setNewAuthor('')
        }
    }

    const toggleAuthor = (a) => setSelectedAuthors((p) => p.find((x) => x.id === a.id) ? p.filter((x) => x.id !== a.id) : [...p, a])

    const handleSave = async () => {
        if (!name.trim()) {
            Alert.alert('Error', 'El nombre de la canción es requerido')
            return
        }

        if (sections.length === 0) {
            Alert.alert('Error', 'La canción debe tener al menos una sección')
            return
        }

        const lyric = sections
            .map((section) => section.lyric.trim())
            .filter(Boolean)
            .join('\n\n')

        const resolvedAuthors = await Promise.all(
            selectedAuthors.map(async (author) => ({
                ...author,
                id: await resolveAuthorId(user?.id, author),
            }))
        )

        const payload = {
            name: name.trim(),
            lyric,
            sections,
            tone,
            author_ids: resolvedAuthors.map((author) => author.id),
        }

        setSaving(true)

        try {
            if (String(id).startsWith('local-')) {
                await updateOfflinePendingSong(
                    user?.id,
                    id,
                    payload,
                    resolvedAuthors
                )

                retrySync()

                Alert.alert(
                    'Borrador actualizado',
                    'Se sincronizará cuando vuelva la conexión.'
                )
                navigation.goBack()
                return
            }

            const hasUnsyncedAuthors = selectedAuthors.some((author) => 
                String(author.id).startsWith('local-')
            )

            if (hasUnsyncedAuthors) {
                await enqueueOfflineSongUpdate(
                    user?.id,
                    id,
                    payload,
                    resolvedAuthors
                )

                retrySync()

                Alert.alert(
                    'Cambios guardados',
                    'La canción y el autor se sincronizarán cuando vuelva la conexión.'
                )
                navigation.goBack()
                return
            }

            try {
                await updateSong(id, payload)

                const cachedSong = await getOfflineData(user?.id, 'song', id)

                if (cachedSong) {
                    const updatedSong = {
                        ...cachedSong,
                        ...payload,
                        id,
                        authors: selectedAuthors,
                        pendingSync: false,
                    }

                    await saveOfflineData(user?.id, 'song', id, updatedSong)
                    await saveOfflineData(
                        user?.id,
                        'song-summary',
                        id,
                        updatedSong
                    )
                }

                navigation.goBack()
            } catch (error) {
                if (error.response) {
                    Alert.alert(
                        'Error',
                        error.response.data?.message ||
                            'No se pudo guardar la canción'
                    )
                    return
                }

                await enqueueOfflineSongUpdate(
                    user?.id,
                    id,
                    payload,
                    selectedAuthors
                )

                Alert.alert(
                    'Guardada sin conexión',
                    'Los cambios se sincronizarán cuando vuelva la conexión.'
                )
                navigation.goBack()
            }
        } catch {
            Alert.alert(
                'Error',
                'No se pudo guardar el cambio en este dispositivo'
            )
        } finally {
            setSaving(false)
        }
    }

    if(loading){
        return(
            <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        )
    }

    return (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            <View style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={() => navigation.goBack()}
                        style={styles.iconBtn}
                    >
                        <Ionicons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>

                    <Text style={styles.headerTitle}>Editar canción</Text>

                    <TouchableOpacity
                        onPress={handleSave}
                        disabled={saving}
                        style={styles.saveBtn}
                    >
                        {saving ? (
                            <ActivityIndicator color={colors.primary} size="small"/>
                        ) : (
                            <Text style={styles.saveBtnText}>Guardar</Text>
                        )}
                    </TouchableOpacity>
                </View>

                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.field}>
                        <Text style={styles.label}>Nombre *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Nombre de la canción"
                            placeholderTextColor={colors.textMuted}
                            value={name}
                            onChangeText={setName}
                        />
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Tono</Text>
                            <TouchableOpacity
                                style={styles.selector}
                                onPress={() => setShowTone(true)}
                            >
                                <Text style={styles.selectorText}>{tone}</Text>
                                <Ionicons
                                    name="chevron-down"
                                    size={16}
                                    color={colors.textMuted}
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.field, { flex: 2 }]}>
                            <Text style={styles.label}>Autores</Text>
                            <TouchableOpacity
                                style={styles.selector}
                                onPress={() => setShowAuthors(true)}
                            >
                                <Text
                                    style={styles.selectorText}
                                    numberOfLines={1}
                                >
                                    {selectedAuthors.length > 0
                                        ? selectedAuthors.map((author) => author.name).join(', ')
                                    : 'Seleccionar...'}
                                </Text>
                                <Ionicons
                                    name="chevron-down"
                                    size={16}
                                    color={colors.textMuted}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <SongSectionEditor
                        sections={sections}
                        onChange={setSections}
                        fontScale={fontScale}
                    />
                </ScrollView>
                
                <Modal
                    visible={showTone}
                    transparent
                    animationType="slide"
                    onRequestClose={() => setShowTone(false)}
                >
                    <View style={styles.overlay}>
                        <View style={styles.sheet}>
                            <Text style={styles.sheetTitle}>Seleccionar tono</Text>

                            <FlatList
                                data={TONES}
                                keyExtractor={(item) => item}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={styles.optionRow}
                                        onPress={() => {
                                            setTone(item)
                                            setShowTone(false)
                                        }}
                                    >
                                        <Text style={styles.optionText}>{item}</Text>
                                        {tone === item && (
                                            <Ionicons
                                                name="checkmark"
                                                size={18}
                                                color={colors.primary}
                                            />
                                        )}
                                    </TouchableOpacity>
                                )}
                                style={{ maxHeight: 320 }}
                            />

                            <TouchableOpacity
                                style={styles.btnCancel}
                                onPress={() => setShowTone(false)}
                            >
                                <Text style={styles.btnCancelText}>Cancelar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                <Modal
                    visible={showAuthors}
                    transparent
                    animationType="slide"
                    onRequestClose={() => setShowAuthors(false)}
                >
                    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                        <View style={styles.overlay}>
                            <View style={styles.sheet}>
                                <Text style={styles.sheetTitle}>Autores</Text>

                                <View style={styles.addAuthorRow}>
                                    <TextInput
                                        style={styles.addAuthorInput}
                                        placeholder="Nuevo autor..."
                                        placeholderTextColor={colors.textMuted}
                                        value={newAuthor}
                                        onChangeText={setNewAuthor}
                                    />
                                    <TouchableOpacity
                                        onPress={handleAddAuthor}
                                        style={styles.addAuthorBtn}
                                    >
                                        <Ionicons
                                            name="add-circle"
                                            size={28}
                                            color={colors.primary}
                                        />
                                    </TouchableOpacity>
                                </View>

                                <FlatList
                                    data={authors}
                                    keyExtractor={(item) => String(item.id)}
                                    renderItem={({ item }) => {
                                        const selected = selectedAuthors.some(
                                            (author) => author.id === item.id
                                        )

                                        return (
                                            <TouchableOpacity
                                                style={styles.optionRow}
                                                onPress={() => toggleAuthor(item)}
                                            >
                                                <Text style={styles.optionText}>
                                                    {item.name}
                                                </Text>
                                                {selected && (
                                                    <Ionicons
                                                        name="checkmark"
                                                        size={18}
                                                        color={colors.primary}
                                                    />
                                                )}
                                            </TouchableOpacity>
                                        )
                                    }}
                                    style={{ maxHeight: 280 }}
                                />

                                <TouchableOpacity
                                    style={styles.btnPrimary}
                                    onPress={() => setShowAuthors(false)}
                                >
                                    <Text style={styles.btnPrimaryText}>Listo</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>
            </View>
        </KeyboardAvoidingView>
    )

}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
    header: { flexDirection: 'row', alignItems: 'center', paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
    iconBtn: { padding: spacing.xs },
    headerTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
    saveBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
    saveBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
    scroll: { flex: 1 },
    scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
    field: { gap: spacing.xs },
    row: { flexDirection: 'row', gap: spacing.md },
    label: { fontSize: 13, fontWeight: '600', color: colors.text },
    input: { height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 15, color: colors.text, backgroundColor: colors.background },
    selector: { height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.background },
    selectorText: { fontSize: 14, color: colors.text, flex: 1, marginRight: spacing.xs },
    textarea: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingTop: spacing.md, fontSize: 15, color: colors.text, minHeight: 220, backgroundColor: colors.background },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
    sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
    optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    optionText: { fontSize: 15, color: colors.text },
    addAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    addAuthorInput: { flex: 1, height: 46, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 15, color: colors.text, backgroundColor: colors.background },
    addAuthorBtn: { padding: spacing.xs },
    btnPrimary: { height: 52, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadow.primary },
    btnPrimaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontSize: 15, color: colors.textSecondary },
})
