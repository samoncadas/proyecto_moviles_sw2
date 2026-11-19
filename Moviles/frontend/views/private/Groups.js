import { useFeedback } from '../../store/feedbackStore'
import { useState, useCallback } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, RefreshControl, StyleSheet, KeyboardAvoidingView
} from 'react-native'
import { useNavigation, useFocusEffect } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getGroups, createGroup } from '../../services/groups'
import GroupCard from '../../components/GroupCard'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'   
import {useAuth} from '../../store/authStore'
import {
    saveOfflineData,
    getOfflineList
} from '../../services/offlineCache'
import {useOfflineSync} from '../../store/offlineSyncStore'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import EmptyState from '../../components/EmptyState'

export default function Groups() {
    const { showAlert } = useFeedback()
    const [groups, setGroups] = useState([])
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [showCreate, setShowCreate] = useState(false)
    const [newName, setNewName] = useState('')
    const [creating, setCreating] = useState(false)
    const navigation = useNavigation()
    const {user} = useAuth()
    const {isConnected} = useOfflineSync()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const fetchGroups = useCallback(async () => {
        try {
            const res = await getGroups()
            const list = res.data.groups || res.data || []
            setGroups(list)

            await Promise.all(
                list.map((group) =>
                    saveOfflineData(user?.id, 'group-summary', group.id, group)
                )
            )
        } catch {
            const [cachedSummaries, cachedDetails] = await Promise.all([
                getOfflineList(user?.id, 'group-summary'),
                getOfflineList(user?.id, 'group')
            ])

            const availableIds = new Set(
                cachedDetails
                    .map((group) => group.id || group._id)
                    .filter((groupId) => groupId != null)
                    .map(String)
            )

            const availableGroups = cachedSummaries.filter((group) =>
                availableIds.has(String(group.id || group._id))
            )

            setGroups(availableGroups)

            if(availableGroups.length === 0){
                showAlert(
                    'Sin conexión',
                    'No hay grupos completos guardado en este dispositivo'
                )
            }
            
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [user?.id])

    useFocusEffect(useCallback(() => { fetchGroups() }, [fetchGroups]))

    const handleCreate = async () => {
        if (!newName.trim()) return
        setCreating(true)
        try {
            await createGroup(newName.trim())
            setNewName(''); setShowCreate(false); fetchGroups()
        } catch {
            showAlert('Error', 'No se pudo crear el grupo')
        } finally {
            setCreating(false)
        }
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Grupos</Text>
            </View>

            {loading ? (
                <LoadingSkeleton variant='group' count ={4} />
            ) : (
                <FlatList
                    data={groups}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                        <GroupCard group={item} onPress={() => navigation.navigate('GroupDetail', { id: item.id })} />
                    )}
                    contentContainerStyle={styles.list}
                    ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchGroups() }} colors={[colors.primary]} />}
                    ListEmptyComponent={
                        <EmptyState
                            icon="people-outline"
                            title="Aún no tienes grupos"
                            message="Crea un grupo para colaborar con otros músicos."
                            actionLabel="Crear grupo"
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
                            <Text style={styles.sheetTitle}>Nuevo grupo</Text>
                            <TextInput
                                style={styles.sheetInput}
                                placeholder="Nombre del grupo"
                                placeholderTextColor={colors.textMuted}
                                value={newName}
                                onChangeText={setNewName}
                                autoFocus
                            />
                            {!isConnected && (
                                <Text style={styles.offlineMessage}>
                                    Crear grupos requiere conexión a internet
                                </Text>
                            )}
                            <TouchableOpacity style={[styles.btnPrimary, (!isConnected || creating) && styles.disabledAction]} onPress={handleCreate} disabled={creating || !isConnected} activeOpacity={0.85}>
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
    offlineMessage: {
        fontFamily: 'SpaceGrotesk', fontSize: 13,
        color: colors.textSecondary,
        textAlign: 'center',
    },
    disabledAction: {
        opacity: 0.5,
    },
})
