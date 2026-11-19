import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { canEditCollection, getCollections, addSongToCollection } from '../services/collections'
import { getOfflineList, saveOfflineData } from '../services/offlineCache'
import { enqueueCollectionSongAddition } from '../services/offlineCollections'
import { isNetworkFailure } from '../services/songCache'
import { useAuth } from '../store/authStore'
import { useFeedback } from '../store/feedbackStore'
import { useTheme } from '../store/themeStore'

export default function SongCollectionPicker({ songs, onClose, onDone }) {
    const { user } = useAuth()
    const { colors } = useTheme()
    const { showToast, showAlert } = useFeedback()
    const [collections, setCollections] = useState(null)
    const [error, setError] = useState(false)
    const [saving, setSaving] = useState(false)
    const busy = useRef(false)
    useEffect(() => {
        let active = true
        async function load() {
            let list
            try {
                const res = await getCollections()
                list = res.data.collections || res.data
                await Promise.all(list.map(c => saveOfflineData(user.id, 'collection-summary', c._id || c.id, c)))
            } catch (err) {
                if (!isNetworkFailure(err)) throw err
                list = await getOfflineList(user.id, 'collection-summary')
            }
            if (active) setCollections(list.filter(c => canEditCollection(c, user.id)))
        }
        load().catch(() => { if (active) setError(true) })
        return () => { active = false }
    }, [user.id])

    async function add(collection) {
        if (busy.current) return
        busy.current = true
        setSaving(true)
        const id = collection._id || collection.id
        let added = 0, existing = 0, pending = 0
        const failed = []
        for (const song of songs) {
            try {
                await addSongToCollection(id, song.id)
                added++
            } catch (err) {
                if (err.response?.status === 409) existing++
                else if (isNetworkFailure(err)) {
                    try {
                        await enqueueCollectionSongAddition(user.id, id, song)
                        pending++
                    } catch { failed.push(song) }
                } else failed.push(song)
            }
        }
        onDone(failed)
        const counts = [[added, 'agregadas'], [existing, 'ya en la colección'], [pending, 'pendientes de sincronizar'], [failed.length, 'sin agregar']]
        const message = counts.filter(([n]) => n).map(([n, label]) => n + ' ' + label).join(' · ')
        if (failed.length) showAlert('No se pudo completar', message)
        else showToast(collection.name, message)
    }
    const close = () => { if (!busy.current) onClose() }
    return <Modal transparent animationType="fade" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: colors.surface, padding: 24, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '75%' }}>
                <Text style={{ fontFamily: 'Righteous', color: colors.text, fontSize: 20 }}>Agregar a una colección</Text>
                {error || collections?.length === 0 ? <Text style={{ color: colors.textSecondary, marginVertical: 20 }}>{error ? 'No se pudieron cargar tus colecciones.' : 'No hay colecciones disponibles para editar.'}</Text>
                    : !collections || saving ? <ActivityIndicator color={colors.primary} style={{ margin: 20 }} />
                    : <ScrollView>{collections.map(c => <Pressable accessibilityRole="button" key={c._id || c.id} onPress={() => add(c)} style={{ paddingVertical: 14 }}>
                        <Text style={{ color: colors.text, fontFamily: 'SpaceGroteskMedium' }}>{c.name}</Text>
                    </Pressable>)}</ScrollView>}
                <Pressable accessibilityRole="button" disabled={saving} onPress={close} style={{ paddingVertical: 14 }}>
                    <Text style={{ color: colors.primary }}>Cancelar</Text>
                </Pressable>
            </View>
        </View>
    </Modal>
}
