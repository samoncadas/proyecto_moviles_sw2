import { useState, useEffect } from 'react'
import { View, Text, TextInput, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Modal, FlatList, StyleSheet } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getSong, updateSong, getAuthors, createAuthor } from '../../services/songs'
import { colors, spacing, radius, shadow } from '../../styles/theme'
import {useAccessibility} from '../../store/accessibilityStore'
import SongSectionEditor from '../../components/SongSectionsEditor'
import { useAuth } from '../../store/authStore'
import {
    getOfflineData,
    saveOfflineData,
} from '../../services/offlineCache'
import { updateOfflinePendingSong } from '../../services/offlineSongs'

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

                const authorsResponse = await getAuthors().catch(() => ({
                    data: song.authors || [],
                }))

                setName(song.name || '')
                setSections(
                    Array.isArray(song.sections) && song.sections.length > 0
                        ? song.sections
                        : [{
                            id: `legacy-${song.id}`,
                            type: 'Letra',
                            title: 'Letra',
                            lyric: song.lyric || '',
                        }]
                )
                setTone(song.tone || 'C')
                setSelectedAuthors(song.authors || [])
                setAuthors(authorsResponse.data || [])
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
        if (!newAuthor.trim()) return
        try {
            const res = await createAuthor(newAuthor.trim())
            const a = res.data.author
            setAuthors((p) => [...p, a]); setSelectedAuthors((p) => [...p, a])
        } catch (e) {
            if (e.response?.status === 409) {
                const ex = authors.find((a) => a.name.toLowerCase() === newAuthor.toLowerCase())
                if (ex && !selectedAuthors.find((a) => a.id === ex.id)) setSelectedAuthors((p) => [...p, ex])
            }
        } finally { setNewAuthor('') }
    }

    const toggleAuthor = (a) => setSelectedAuthors((p) => p.find((x) => x.id === a.id) ? p.filter((x) => x.id !== a.id) : [...p, a])

    const handleSave = async () => {
        if (!name.trim()) { 
            Alert.alert('Error', 'El nombre de la cancion es requerido')
            return
        }

        if(sections.length === 0){
            Alert.alert('Error', 'La canción debe tener al menos una sección')
            return
        }

        const lyric = sections
            .map((section) => section.lyric.trim())
            .filter(Boolean)
            .join('\n\n')
        
        setSaving(true)
        try {
            const payload = {
                name: name.trim(),
                lyric,
                sections,
                tone,
                author_ids: selectedAuthors.map((author) => author.id),
            }

            if (String(id).startsWith('local-')) {
                await updateOfflinePendingSong(user?.id, id, payload, selectedAuthors)

                Alert.alert(
                    'Borrador actualizado',
                    'Los cambios se sincronizarán junto con la canción cuando vuelva la conexión.'
                )
                navigation.goBack()
                return
            }

            await updateSong(id, payload)
            navigation.goBack()
        } catch (e) { Alert.alert('Error', e.response?.data?.message || 'Error al guardar') }
        finally { setSaving(false) }
    }

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
                    <Ionicons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Editar canción</Text>
                <TouchableOpacity onPress={handleSave} disabled={saving} style={styles.saveBtn}>
                    {saving ? <ActivityIndicator color={colors.primary} size="small" /> : <Text style={styles.saveBtnText}>Guardar</Text>}
                </TouchableOpacity>
            </View>

            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                <View style={styles.field}>
                    <Text style={styles.label}>Nombre *</Text>
                    <TextInput style={styles.input} value={name} onChangeText={setName} placeholderTextColor={colors.textMuted} />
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
            </Modal>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.white },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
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
    sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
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
