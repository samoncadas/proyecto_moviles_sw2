import { useState, useEffect } from 'react'
import { View, Text, FlatList, TouchableOpacity, Alert, ActivityIndicator, Modal, TextInput, StyleSheet } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getGroup, deleteGroup, addMember, removeMember } from '../../services/groups'
import { useAuth } from '../../store/authStore'
import { colors, spacing, radius, shadow } from '../../styles/theme'

const PERMISSIONS = ['admin', 'editor', 'reader']
const PERM_LABELS = { admin: 'Admin', editor: 'Editor', reader: 'Lector' }
const PERM_STYLES = {
    admin:  { bg: '#FEE2E2', text: '#B91C1C' },
    editor: { bg: '#FEF3C7', text: '#B45309' },
    reader: { bg: '#D1FAE5', text: '#065F46' },
}

export default function GroupDetail() {
    const route = useRoute()
    const { id } = route.params
    const navigation = useNavigation()
    const { user } = useAuth()
    const [group, setGroup] = useState(null)
    const [loading, setLoading] = useState(true)
    const [myPermission, setMyPermission] = useState(null)
    const [showAdd, setShowAdd] = useState(false)
    const [newEmail, setNewEmail] = useState('')
    const [newPerm, setNewPerm] = useState('reader')
    const [adding, setAdding] = useState(false)

    useEffect(() => { loadGroup() }, [id])

    const loadGroup = async () => {
        try {
            const res = await getGroup(id)
            const g = res.data.group || res.data
            setGroup(g)
            setMyPermission(g.members?.find((m) => m.id_user === user?.id)?.permission)
        } catch { Alert.alert('Error', 'No se pudo cargar'); navigation.goBack() }
        finally { setLoading(false) }
    }

    const handleAddMember = async () => {
        if (!newEmail.trim()) return
        setAdding(true)
        try {
            await addMember(id, newEmail.trim().toLowerCase(), newPerm)
            setShowAdd(false); setNewEmail(''); setNewPerm('reader'); loadGroup()
        } catch (e) { Alert.alert('Error', e.response?.data?.message || 'Error al agregar') }
        finally { setAdding(false) }
    }

    const handleRemove = (userId) => {
        Alert.alert('Remover', '¿Remover este miembro?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Remover', style: 'destructive', onPress: async () => { try { await removeMember(id, userId); loadGroup() } catch { Alert.alert('Error', 'No se pudo remover') } } },
        ])
    }

    const handleDelete = () => {
        Alert.alert('Eliminar grupo', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Eliminar', style: 'destructive', onPress: async () => { try { await deleteGroup(id); navigation.goBack() } catch { Alert.alert('Error', 'No se pudo eliminar') } } },
        ])
    }

    if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>

    const isAdmin = myPermission === 'admin'

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.title} numberOfLines={1}>{group?.name}</Text>
                {isAdmin && (
                    <TouchableOpacity style={styles.backBtn} onPress={handleDelete}>
                        <Ionicons name="trash-outline" size={22} color={colors.error} />
                    </TouchableOpacity>
                )}
            </View>

            <View style={styles.subHeader}>
                <Text style={styles.subHeaderText}>{group?.members?.length || 0} miembro(s)</Text>
                {isAdmin && (
                    <TouchableOpacity style={styles.addMemberBtn} onPress={() => setShowAdd(true)}>
                        <Ionicons name="person-add-outline" size={16} color={colors.primary} />
                        <Text style={styles.addMemberText}>Agregar</Text>
                    </TouchableOpacity>
                )}
            </View>

            <FlatList
                data={group?.members || []}
                keyExtractor={(item) => String(item.id_user)}
                renderItem={({ item }) => {
                    const ps = PERM_STYLES[item.permission] || { bg: '#F3F4F6', text: '#374151' }
                    return (
                        <View style={styles.memberRow}>
                            <View style={styles.memberAvatar}>
                                <Text style={styles.memberAvatarText}>{item.name?.charAt(0)?.toUpperCase() || '?'}</Text>
                            </View>
                            <View style={styles.memberInfo}>
                                <Text style={styles.memberName}>
                                    {item.name}{item.id_user === user?.id ? ' (yo)' : ''}
                                </Text>
                            </View>
                            <View style={[styles.permBadge, { backgroundColor: ps.bg }]}>
                                <Text style={[styles.permText, { color: ps.text }]}>{PERM_LABELS[item.permission]}</Text>
                            </View>
                            {isAdmin && item.id_user !== user?.id && (
                                <TouchableOpacity onPress={() => handleRemove(item.id_user)} style={styles.removeBtn}>
                                    <Ionicons name="remove-circle" size={22} color={colors.error} />
                                </TouchableOpacity>
                            )}
                        </View>
                    )
                }}
                contentContainerStyle={styles.list}
                ItemSeparatorComponent={() => <View style={styles.separator} />}
                ListEmptyComponent={<View style={styles.empty}><Ionicons name="people-outline" size={56} color={colors.border} /><Text style={styles.emptyTitle}>Sin miembros</Text></View>}
            />

            <Modal visible={showAdd} transparent animationType="slide">
                <View style={styles.overlay}>
                    <View style={styles.sheet}>
                        <Text style={styles.sheetTitle}>Agregar miembro</Text>
                        <Text style={styles.fieldLabel}>Correo del usuario</Text>
                        <TextInput
                            style={styles.sheetInput}
                            placeholder="usuario@correo.com"
                            placeholderTextColor={colors.textMuted}
                            value={newEmail}
                            onChangeText={setNewEmail}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoFocus
                        />
                        <Text style={styles.fieldLabel}>Permiso</Text>
                        <View style={styles.permRow}>
                            {PERMISSIONS.map((p) => (
                                <TouchableOpacity
                                    key={p}
                                    style={[styles.permOption, newPerm === p && styles.permOptionActive]}
                                    onPress={() => setNewPerm(p)}
                                >
                                    <Text style={[styles.permOptionText, newPerm === p && styles.permOptionTextActive]}>
                                        {PERM_LABELS[p]}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TouchableOpacity style={styles.btnPrimary} onPress={handleAddMember} disabled={adding} activeOpacity={0.85}>
                            {adding ? <ActivityIndicator color={colors.white} /> : <Text style={styles.btnPrimaryText}>Agregar</Text>}
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.btnCancel} onPress={() => { setShowAdd(false); setNewEmail('') }}>
                            <Text style={styles.btnCancelText}>Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
    header: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
    backBtn: { padding: spacing.xs },
    title: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.text },
    subHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.background },
    subHeaderText: { fontSize: 13, color: colors.textSecondary },
    addMemberBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    addMemberText: { fontSize: 14, fontWeight: '600', color: colors.primary },
    list: { paddingBottom: 40 },
    memberRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: spacing.md },
    memberAvatar: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
    memberAvatarText: { fontSize: 16, fontWeight: '700', color: colors.primary },
    memberInfo: { flex: 1 },
    memberName: { fontSize: 14, fontWeight: '600', color: colors.text },
    permBadge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3 },
    permText: { fontSize: 12, fontWeight: '700' },
    removeBtn: { padding: spacing.xs },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: spacing.md + 40 + spacing.md },
    empty: { alignItems: 'center', paddingTop: 80, gap: spacing.sm },
    emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.textSecondary },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md },
    sheetTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
    fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.text },
    sheetInput: { height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 15, color: colors.text, backgroundColor: colors.background },
    permRow: { flexDirection: 'row', gap: spacing.sm },
    permOption: { flex: 1, height: 40, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    permOptionActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    permOptionText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    permOptionTextActive: { color: colors.white },
    btnPrimary: { height: 52, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', ...shadow.primary },
    btnPrimaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontSize: 15, color: colors.textSecondary },
})
