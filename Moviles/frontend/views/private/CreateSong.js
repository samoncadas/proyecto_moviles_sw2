import { useFeedback } from '../../store/feedbackStore'
import { useState, useEffect } from 'react'
import { View, Text, TextInput, ScrollView, TouchableOpacity, ActivityIndicator, Modal, FlatList, StyleSheet, KeyboardAvoidingView } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { createSong, getAuthors, createAuthor } from '../../services/songs'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import { useAccessibility } from '../../store/accessibilityStore'
import SongSectionEditor from '../../components/SongSectionsEditor'
import { useAuth } from '../../store/authStore'
import { enqueueOfflineSong } from '../../services/offlineSongs'
import { getOfflineList, saveOfflineData } from '../../services/offlineCache'
import { enqueueOfflineAuthor, resolveAuthorId } from '../../services/offlineAuthors'
import {useOfflineSync} from '../../store/offlineSyncStore'

const TONES = ['C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B']

export default function CreateSong() {
    const { showAlert, showToast } = useFeedback()
    const {fontScale} = useAccessibility()
    const navigation = useNavigation()
    const [name, setName] = useState('')
    const [sections, setSections] = useState([])
    const [tone, setTone] = useState('C')
    const [selectedAuthors, setSelectedAuthors] = useState([])
    const [authors, setAuthors] = useState([])
    const [newAuthor, setNewAuthor] = useState('')
    const [loading, setLoading] = useState(false)
    const [showTone, setShowTone] = useState(false)
    const [showAuthors, setShowAuthors] = useState(false)
    const {user} = useAuth()
    const {retrySync} = useOfflineSync()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const loadAuthors = async() => {
        try{
            const res = await getAuthors()
            const list = Array.isArray(res.data)
                ? res.data
                : res.data.authors || []

            setAuthors(list)
            
            await Promise.all(
                list.map((author) =>
                saveOfflineData(user?.id, 'author', author.id, author))
            )
        } catch{
            const cachedAuthors = await getOfflineList(user?.id, 'author')
            setAuthors(cachedAuthors)
        }
    }

    useEffect(() => {
        loadAuthors()
    }, [user?.id])
    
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
                showAlert(
                    'Error',
                    error.response.data?.message || 'No se pudo crear el autor'
                )
                return
            }

            try{
                const localAuthor = await enqueueOfflineAuthor(
                    user?.id,
                    authorName
                )

                setAuthors((current) => [...current, localAuthor])
                setSelectedAuthors((current) => [...current, localAuthor])
                retrySync()

                showToast(
                    'Autor guardado',
                    'Se sincronizará junto con la canción cuando vuelva la conexión'
                )
            } catch{
                showAlert(
                    'Error',
                    'No se pudo guardar el autor en este dispositivo'
                )
            }
        } finally { setNewAuthor('') }
    }

    const toggleAuthor = (a) => setSelectedAuthors((p) => p.find((x) => x.id === a.id) ? p.filter((x) => x.id !== a.id) : [...p, a])

    const handleCreate = async () => {
        if (!name.trim()) {
            showAlert('Error', 'El nombre de la canción es requerido')
            return
        }

        if (sections.length === 0) {
            showAlert('Error', 'Agrega al menos una sección')
            return
        }

        const lyric = sections
            .map((section) => section.lyric.trim())
            .filter(Boolean)
            .join('\n\n')

        setLoading(true)

        try {
            const authorIds = await Promise.all(
                selectedAuthors.map((author) =>
                    resolveAuthorId(user?.id, author)
                )
            )

            const resolvedAuthors = selectedAuthors.map((author, index) => ({
                ...author,
                id: authorIds[index],
            }))

            const payload = {
                name: name.trim(),
                lyric,
                sections,
                tone,
                author_ids: authorIds,
            }

            const hasUnsyncedAuthor = authorIds.some((authorId) =>
                String(authorId).startsWith('local-author-')
            )

            if (hasUnsyncedAuthor) {
                await enqueueOfflineSong(user?.id, payload, resolvedAuthors)
                await retrySync()

                showToast(
                    'Guardada',
                    'La canción y el autor se sincronizarán cuando haya conexión.'
                )
                navigation.goBack()
                return
            }

            try {
                await createSong(payload)
                navigation.goBack()
            } catch (error) {
                if (error.response) {
                    showAlert(
                        'Error',
                        error.response.data?.message ||
                            'No se pudo crear la canción'
                    )
                    return
                }

                await enqueueOfflineSong(user?.id, payload, resolvedAuthors)
                await retrySync()

                showToast(
                    'Guardada sin conexión',
                    'La canción se sincronizará cuando vuelva la conexión.'
                )
                navigation.goBack()
            }
        } catch {
            showAlert(
                'Error',
                'No se pudo preparar la canción para guardarla'
            )
        } finally {
            setLoading(false)
        }
    }

    return (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
            <View style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                        <Ionicons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Nueva canción</Text>
                    <TouchableOpacity onPress={handleCreate} disabled={loading} style={styles.saveBtn}>
                        {loading ? <ActivityIndicator color={colors.primary} size="small" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                    <View style={styles.field}>
                        <Text style={styles.label}>Nombre *</Text>
                        <TextInput style={styles.input} placeholder="Nombre de la canción" placeholderTextColor={colors.textMuted} value={name} onChangeText={setName} />
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Tono</Text>
                            <TouchableOpacity style={styles.selector} onPress={() => setShowTone(true)}>
                                <Text style={styles.selectorText}>{tone}</Text>
                                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                            </TouchableOpacity>
                        </View>
                        <View style={[styles.field, { flex: 2 }]}>
                            <Text style={styles.label}>Autores</Text>
                            <TouchableOpacity style={styles.selector} onPress={() => setShowAuthors(true)}>
                                <Text style={styles.selectorText} numberOfLines={1}>
                                    {selectedAuthors.length > 0 ? selectedAuthors.map((a) => a.name).join(', ') : 'Seleccionar...'}
                                </Text>
                                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <SongSectionEditor
                        sections={sections}
                        onChange={setSections}
                        fontScale={fontScale}
                    />
                </ScrollView>

                <Modal visible={showTone} transparent animationType="slide">
                    <View style={styles.overlay}>
                        <View style={styles.sheet}>
                            <Text style={styles.sheetTitle}>Seleccionar tono</Text>
                            <FlatList data={TONES} keyExtractor={(i) => i} renderItem={({ item }) => (
                                <TouchableOpacity style={styles.optionRow} onPress={() => { setTone(item); setShowTone(false) }}>
                                    <Text style={styles.optionText}>{item}</Text>
                                    {tone === item && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                                </TouchableOpacity>
                            )} style={{ maxHeight: 320 }} />
                            <TouchableOpacity style={styles.btnCancel} onPress={() => setShowTone(false)}><Text style={styles.btnCancelText}>Cancelar</Text></TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                <Modal visible={showAuthors} transparent animationType="slide">
                    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                        <View style={styles.overlay}>
                            <View style={styles.sheet}>
                                <Text style={styles.sheetTitle}>Autores</Text>
                                <View style={styles.addAuthorRow}>
                                    <TextInput style={styles.addAuthorInput} placeholder="Nuevo autor..." placeholderTextColor={colors.textMuted} value={newAuthor} onChangeText={setNewAuthor} />
                                    <TouchableOpacity onPress={handleAddAuthor} style={styles.addAuthorBtn}>
                                        <Ionicons name="add-circle" size={28} color={colors.primary} />
                                    </TouchableOpacity>
                                </View>
                                <FlatList data={authors} keyExtractor={(i) => String(i.id)} renderItem={({ item }) => {
                                    const sel = !!selectedAuthors.find((a) => a.id === item.id)
                                    return (
                                        <TouchableOpacity style={styles.optionRow} onPress={() => toggleAuthor(item)}>
                                            <Text style={styles.optionText}>{item.name}</Text>
                                            {sel && <Ionicons name="checkmark" size={18} color={colors.primary} />}
                                        </TouchableOpacity>
                                    )
                                }} style={{ maxHeight: 280 }} />
                                <TouchableOpacity style={styles.btnPrimary} onPress={() => setShowAuthors(false)}><Text style={styles.btnPrimaryText}>Listo</Text></TouchableOpacity>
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
    header: { flexDirection: 'row', alignItems: 'center', paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
    iconBtn: { padding: spacing.xs },
    headerTitle: { flex: 1, fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    saveBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
    saveBtnText: { fontSize: 16, fontFamily: 'SpaceGroteskBold', color: colors.primary },
    scroll: { flex: 1 },
    scrollContent: { padding: spacing.md, gap: spacing.md, paddingBottom: 40 },
    field: { gap: spacing.xs },
    row: { flexDirection: 'row', gap: spacing.md },
    label: { fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    hint: { fontFamily: 'SpaceGrotesk', fontSize: 12, color: colors.textMuted },
    input: { height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text, backgroundColor: colors.background },
    selector: { height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.background },
    selectorText: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.text, flex: 1, marginRight: spacing.xs },
    textarea: { borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingTop: spacing.md, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text, minHeight: 220, backgroundColor: colors.background },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
    sheetTitle: { fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    optionText: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text },
    addAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    addAuthorInput: { flex: 1, height: 46, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text, backgroundColor: colors.background },
    addAuthorBtn: { padding: spacing.xs },
    btnPrimary: { height: 52, borderRadius: radius.full, backgroundColor: colors.primaryFill, alignItems: 'center', justifyContent: 'center', ...shadow.primary },
    btnPrimaryText: { color: colors.primaryText, fontSize: 16, fontFamily: 'SpaceGroteskBold' },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.textSecondary },
})
