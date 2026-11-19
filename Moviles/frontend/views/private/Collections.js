import { useFeedback } from '../../store/feedbackStore'
import { useState, useCallback } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, RefreshControl, StyleSheet, KeyboardAvoidingView
} from 'react-native'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getCollections, createCollection } from '../../services/collections'
import CollectionCard from '../../components/CollectionCard'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import {useAuth} from '../../store/authStore'
import {
    saveOfflineData,
    getOfflineList
} from '../../services/offlineCache'
import { enqueueOfflineCollection, getAllPendingCollectionOperations } from '../../services/offlineCollections'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import EmptyState from '../../components/EmptyState'

export default function Collections() {
    const { showAlert, showToast } = useFeedback()
    const [collections, setCollections] = useState([])
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [showCreate, setShowCreate] = useState(false)
    const [newName, setNewName] = useState('')
    const [creating, setCreating] = useState(false)
    const navigation = useNavigation()
    const {user} = useAuth()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const fetchCollections = useCallback(async () => {
        try {
            const res = await getCollections()
            const list = res.data.collections || res.data || []

            const [cachedSummaries, pendingOperations] = await Promise.all([
                getOfflineList(user?.id, 'collection-summary'),
                getAllPendingCollectionOperations(user?.id),
            ])

            const pendingDeleteIds = new Set(
                pendingOperations
                    .filter((operation) => operation.type === 'delete')
                    .map((operation) => String(operation.collectionId))
            )

            const protectedIds = new Set(
                cachedSummaries
                    .filter((collection) => collection.pendingSync)
                    .map((collection) => String(collection._id || collection.id))
            )

            const visibleServerCollections = list.filter(
                (collection) =>
                    !pendingDeleteIds.has(String(collection._id || collection.id))
            )

            const pendingLocalCollections = cachedSummaries.filter(
                (collection) =>
                    collection.pendingSync &&
                    !pendingDeleteIds.has(String(collection._id || collection.id))
            )

            setCollections([
                ...visibleServerCollections,
                ...pendingLocalCollections.filter(
                    (localCollection) =>
                        !visibleServerCollections.some(
                            (serverCollection) =>
                                String(serverCollection._id || serverCollection.id) ===
                                String(localCollection._id || localCollection.id)
                        )
                )
            ])

            await Promise.all(
                visibleServerCollections
                    .filter(
                        (collection) =>
                            !protectedIds.has(String(collection._id || collection.id))
                    )
                    .map((collection) =>
                        saveOfflineData(
                            user?.id,
                            'collection-summary',
                            collection._id || collection.id,
                            collection
                        )
                    )
            )

        } catch {
            const [cachedSummaries, cachedDetails] = await Promise.all([
                getOfflineList(user?.id, 'collection-summary'),
                getOfflineList(user?.id, 'collection')
            ])

            const availableIds = new Set(
                cachedDetails
                    .map((item) =>
                        item.collection?._id ||
                        item.collection?.id ||
                        item._id ||
                        item.id
                    )
                    .filter((collectionId) => collectionId != null)
                    .map(String)
            )

            const availableCollections = cachedSummaries.filter((collection) =>
                availableIds.has(String(collection._id || collection.id))
            )

            setCollections(availableCollections)

            if(availableCollections.length === 0){
                showAlert(
                    'Sin conexión',
                    'No hay colecciones completas guardadas en este dispositivo'
                )
            }

        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [user?.id])

    useFocusEffect(useCallback(() => { fetchCollections() }, [fetchCollections]))

    const handleCreate = async () => {
        const name = newName.trim()
        if (!name) return

        setCreating(true)

        try {
            await createCollection({ name })
            setNewName('')
            setShowCreate(false)
            fetchCollections()
        } catch (error) {
            if (error.response) {
                showAlert(
                    'Error',
                    error.response.data?.message || 'No se pudo crear la colección'
                )
                return
            }

            try {
                const localCollection = await enqueueOfflineCollection(user?.id, name)

                setCollections((current) => [...current, localCollection])
                setNewName('')
                setShowCreate(false)
                showToast(
                    'Guardada',
                    'La colección se creará en el servidor cuando vuelva la conexión'
                )
            } catch {
                showAlert(
                    'Error',
                    'No se pudo guardar la colección en este dispositivo'
                )
            }
        } finally {
            setCreating(false)
        }
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Colecciones</Text>
            </View>

            {loading ? (
                <LoadingSkeleton variant='collection' count={4} />    
            ) : (
                <FlatList
                    data={collections}
                    keyExtractor={(item) => String(item._id || item.id)}
                    renderItem={({ item }) => (
                        <CollectionCard collection={item} onPress={() => navigation.navigate('CollectionDetail', { id: item._id || item.id })} />
                    )}
                    contentContainerStyle={styles.list}
                    ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchCollections() }} colors={[colors.primary]} />}
                    ListEmptyComponent={
                        <EmptyState
                            icon="albums-outline"
                            title="Aún no tienes colecciones"
                            message="Organiza tus canciones creando una colección."
                            actionLabel="Crear colección"
                            onAction={() => setShowCreate(true)}
                        />
                    }
                />
            )}

            <TouchableOpacity style={styles.fab} onPress={() => setShowCreate(true)} activeOpacity={0.85}>
                <Ionicons name="add" size={28} color={colors.primaryText} />
            </TouchableOpacity>

            <Modal visible={showCreate} transparent animationType="slide">
                <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                    <View style={styles.overlay}>
                        <View style={styles.sheet}>
                            <Text style={styles.sheetTitle}>Nueva colección</Text>
                            <TextInput
                                style={styles.sheetInput}
                                placeholder="Nombre de la colección"
                                placeholderTextColor={colors.textMuted}
                                value={newName}
                                onChangeText={setNewName}
                                autoFocus
                            />
                            <TouchableOpacity style={styles.btnPrimary} onPress={handleCreate} disabled={creating} activeOpacity={0.85}>
                                {creating ? <ActivityIndicator color={colors.primaryText} /> : <Text style={styles.btnPrimaryText}>Crear</Text>}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.btnCancel} onPress={() => { setShowCreate(false); setNewName('') }}>
                                <Text style={styles.btnCancelText}>Cancelar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { backgroundColor: colors.surface, paddingTop: 56, paddingBottom: spacing.md, paddingHorizontal: spacing.md, ...shadow.sm },
    title: { fontSize: 26, fontFamily: 'Righteous', color: colors.text },
    list: { flexGrow: 1, padding: spacing.md, paddingBottom: 90 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    empty: { alignItems: 'center', paddingTop: 80, gap: spacing.sm },
    emptyTitle: { fontSize: 17, fontFamily: 'SpaceGroteskMedium', color: colors.textSecondary },
    emptyText: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textMuted, textAlign: 'center' },
    fab: {
        position: 'absolute', bottom: 24, right: 20,
        width: 56, height: 56, borderRadius: radius.full,
        backgroundColor: colors.primaryFill, alignItems: 'center', justifyContent: 'center', ...shadow.primary,
    },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
    sheetTitle: { fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    sheetInput: {
        height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md,
        paddingHorizontal: spacing.md, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text, backgroundColor: colors.background,
    },
    btnPrimary: { height: 52, borderRadius: radius.full, backgroundColor: colors.primaryFill, alignItems: 'center', justifyContent: 'center', ...shadow.primary },
    btnPrimaryText: { color: colors.primaryText, fontSize: 16, fontFamily: 'SpaceGroteskBold' },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.textSecondary },
})
