import { useState, useEffect } from 'react'
import { View, Text, FlatList, TouchableOpacity, Alert, ActivityIndicator, StyleSheet } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getCollection, deleteCollection, removeSongFromCollection } from '../../services/collections'
import { getSong } from '../../services/songs'
import SongCard from '../../components/SongCard'
import { colors, spacing, radius, shadow } from '../../styles/theme'

export default function CollectionDetail() {
    const route = useRoute()
    const { id } = route.params
    const navigation = useNavigation()
    const [collection, setCollection] = useState(null)
    const [songs, setSongs] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => { loadCollection() }, [id])

    const loadCollection = async () => {
        try {
            const res = await getCollection(id)
            const col = res.data.collection || res.data
            setCollection(col)
            if (col.songs?.length > 0) {
                const details = await Promise.all(col.songs.map((s) => getSong(s.id_song).then((r) => r.data).catch(() => null)))
                setSongs(details.filter(Boolean))
            }
        } catch { Alert.alert('Error', 'No se pudo cargar'); navigation.goBack() }
        finally { setLoading(false) }
    }

    const handleRemoveSong = (songId) => {
        Alert.alert('Quitar canción', '¿Quitar de esta colección?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Quitar', style: 'destructive', onPress: async () => { try { await removeSongFromCollection(id, songId); setSongs((p) => p.filter((s) => s.id !== songId)) } catch { Alert.alert('Error', 'No se pudo quitar') } } },
        ])
    }

    const handleDelete = () => {
        Alert.alert('Eliminar colección', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Eliminar', style: 'destructive', onPress: async () => { try { await deleteCollection(id); navigation.goBack() } catch { Alert.alert('Error', 'No se pudo eliminar') } } },
        ])
    }

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.title} numberOfLines={1}>{collection?.name}</Text>
                <TouchableOpacity style={styles.backBtn} onPress={handleDelete}>
                    <Ionicons name="trash-outline" size={22} color={colors.error} />
                </TouchableOpacity>
            </View>

            <FlatList
                data={songs}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                    <View style={styles.songRow}>
                        <View style={{ flex: 1 }}>
                            <SongCard song={item} onPress={() => navigation.navigate('SongDetail', { id: item.id })} />
                        </View>
                        <TouchableOpacity style={styles.removeBtn} onPress={() => handleRemoveSong(item.id)}>
                            <Ionicons name="remove-circle" size={24} color={colors.error} />
                        </TouchableOpacity>
                    </View>
                )}
                contentContainerStyle={styles.list}
                ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
                ListEmptyComponent={
                    <View style={styles.empty}>
                        <Ionicons name="musical-notes-outline" size={56} color={colors.border} />
                        <Text style={styles.emptyTitle}>Colección vacía</Text>
                        <Text style={styles.emptyText}>Agrega canciones desde el detalle de cada canción</Text>
                    </View>
                }
            />
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
    header: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
    backBtn: { padding: spacing.xs },
    title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
    list: { padding: spacing.md, paddingBottom: 40 },
    songRow: { flexDirection: 'row', alignItems: 'center' },
    removeBtn: { padding: spacing.sm },
    empty: { alignItems: 'center', paddingTop: 80, gap: spacing.sm },
    emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.textSecondary },
    emptyText: { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
})
