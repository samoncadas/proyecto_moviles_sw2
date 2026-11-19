import SongMenu from '../../components/SongMenu'
import { useFeedback } from '../../store/feedbackStore'
import { useState, useEffect } from 'react'
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Modal, TextInput, StyleSheet, Touchable, KeyboardAvoidingView } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { getGroup, leaveGroup, resolveInvitation, deleteGroup, addMember, removeMember, updateMember } from '../../services/groups'
import { getCollections, getGroupCollections, deleteCollection, deleteGroupCollection, assignCollectionToGroup } from '../../services/collections'
import { useAuth } from '../../store/authStore'
import CollectionCard from '../../components/CollectionCard'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import {saveOfflineData, getOfflineData, getOfflineList, removeOfflineData} from '../../services/offlineCache'
import NetInfo from '@react-native-community/netinfo'
import { submitReport, blockUser } from '../../services/moderation'
import LoadingSkeleton from '../../components/LoadingSkeleton'
import EmptyState from '../../components/EmptyState'

const PERMISSIONS = ['admin', 'editor', 'reader']
const PERM_LABELS = { admin: 'Admin', editor: 'Editor', reader: 'Lector' }
const PERM_DESCRIPTIONS = {
    admin: 'Gestiona grupo y roles',
    editor: 'Organiza colecciones',
    reader: 'Solo consulta',
}

export default function GroupDetail() {
    const { showAlert, showToast } = useFeedback()
    const route = useRoute()
    const { id } = route.params
    const navigation = useNavigation()
    const { user } = useAuth()

    const [group, setGroup] = useState(null)
    const [collections, setCollections] = useState([])
    const [loading, setLoading] = useState(true)
    const [myPermission, setMyPermission] = useState(null)
    const [activeTab, setActiveTab] = useState('collections')

    const [showAddCollection, setShowAddCollection] = useState(false)
    const [availableCollections, setAvailableCollections] = useState([])
    const [loadingAvailableCollections, setLoadingAvailableCollections] = useState(false)
    const [assigningCollectionId, setAssigningCollectionId] = useState(null)

    const [choosingSuccessor, setChoosingSuccessor] = useState(false)
    const [leaving, setLeaving] = useState(false)
    const [showAdd, setShowAdd] = useState(false)
    const [newEmail, setNewEmail] = useState('')
    const [newPerm, setNewPerm] = useState('reader')
    const [adding, setAdding] = useState(false)

    const [showEditPerm, setShowEditPerm] = useState(false)
    const [editingMember, setEditingMember] = useState(null)
    const [editPerm, setEditPerm] = useState('reader')
    const [savingPerm, setSavingPerm] = useState(false)

    const [isOnline, setIsOnline] = useState(true)
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const permissionStyles = {
        admin: { bg: colors.roleAdminBg, text: colors.roleAdminText },
        editor: { bg: colors.roleEditorBg, text: colors.roleEditorText },
        reader: { bg: colors.roleReaderBg, text: colors.roleReaderText },
    }

    useEffect(() => { loadAll() }, [id])
    useEffect(() => {
        const unsubscribe = NetInfo.addEventListener((network) => {
            setIsOnline(
                network.isConnected === true &&
                network.isInternetReachable !== false
            )
        })

        return unsubscribe
    }, [])

    const loadAll = async () => {
        try {
            const groupRes = await getGroup(id)
            const g = groupRes.data.group || groupRes.data
            await saveOfflineData(user?.id, 'group', id, g)
            setGroup(g)
            setMyPermission(g.members?.find((m) => m.id_user === user?.id)?.permission)
        } catch (error) {
            if (error.response) {
                showAlert('Grupo', error.response.data?.message || 'No se pudo abrir el grupo')
                navigation.goBack()
                return
            }
            const cachedGroup = await getOfflineData(user?.id, 'group', id)

            if(cachedGroup){
                setGroup(cachedGroup)
                setMyPermission(
                    cachedGroup.members?.find((m) => m.id_user === user?.id)?.permission
                )
            } else{
                showAlert('Error', 'No hay conexión y este grupo no está guardado')
                navigation.goBack()
                return
            }
        } finally {
            setLoading(false)
        }
        // Load collections independently so a failure here doesn't crash the group view
        loadCollections()
    }

    const loadCollections = async () => {
        try{
            const res = await getGroupCollections(id)
            const data = res.data.collections || res.data || []
            setCollections(data)
            await saveOfflineData(user?.id, 'groups-collections', id, data)
        } catch{
            const [cachedCollections, cachedDetails] = await Promise.all([
                getOfflineData(user?.id, 'groups.collection', id),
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
            
            setCollections(
                (cachedCollections || []).filter((collection) =>
                    availableIds.has(String(collection._id || collection.id)))
            )
        }
    }

    const openAddCollectionModal = async () => {
        setShowAddCollection(true)
        setLoadingAvailableCollections(true)

        try {
            const res = await getCollections()
            const allCollections = res.data.collections || res.data || []

            const currentIds = new Set(
                collections.map((collection) =>
                    String(collection._id || collection.id)
                )
            )

            setAvailableCollections(
                allCollections.filter((collection) => {
                    const collectionId = collection._id || collection.id

                    return (
                        String(collection.id_user) === String(user?.id) &&
                        collection.id_group == null &&
                        !currentIds.has(String(collectionId))
                    )
                })
            )
        } catch {
            showAlert('Error', 'No se pudieron cargar tus colecciones')
            setShowAddCollection(false)
        } finally {
            setLoadingAvailableCollections(false)
        }
    }

    const handleAddCollectionToGroup = async (collection) => {
        const collectionId = collection._id || collection.id
        setAssigningCollectionId(String(collectionId))

        try {
            await assignCollectionToGroup(collectionId, id)

            setCollections((current) => [
                ...current,
                { ...collection, id_group: id },
            ])
            setShowAddCollection(false)
            showToast('Listo', 'Colección agregada al grupo')
            loadCollections()
        } catch (error) {
            showAlert(
                'Error',
                error.response?.data?.message ||
                    'No se pudo agregar la colección al grupo'
            )
        } finally {
            setAssigningCollectionId(null)
        }
    }

    const handleAddMember = async () => {
        if (!newEmail.trim()) return
        setAdding(true)
        try {
            await addMember(id, newEmail.trim().toLowerCase(), newPerm)
            showToast('Invitación enviada', newEmail.trim())
            setShowAdd(false); setNewEmail(''); setNewPerm('reader')
            const res = await getGroup(id)
            setGroup(res.data.group || res.data)
        } catch (e) { showAlert('Error', e.response?.data?.message || 'No se pudo enviar la invitación') }
        finally { setAdding(false) }
    }

    const openEditPerm = (member) => {
        setEditingMember(member)
        setEditPerm(member.permission)
        setShowEditPerm(true)
    }

    const handleUpdatePermission = async () => {
        if (!editingMember) return
        setSavingPerm(true)
        try {
            await updateMember(id, editingMember.id_user, editPerm)
            setShowEditPerm(false)
            const res = await getGroup(id)
            const g = res.data.group || res.data
            setGroup(g)
            setMyPermission(g.members?.find((m) => m.id_user === user?.id)?.permission)
        } catch (e) {
            showAlert('Error', e.response?.data?.message || 'No se pudo actualizar el permiso')
        } finally {
            setSavingPerm(false)
        }
    }

    const handleRemoveMember = (userId) => {
        showAlert('Remover', '¿Remover este miembro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Remover', style: 'destructive', onPress: async () => {
                    try {
                        await removeMember(id, userId)
                        const res = await getGroup(id)
                        setGroup(res.data.group || res.data)
                    } catch { showAlert('Error', 'No se pudo remover') }
                }
            },
        ])
    }

    const handleReportMember = (member) => {
        showAlert(
            'Denunciar usuario',
            `¿Por qué quieres denunciar a ${member.name || 'este usuario'}?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Acoso',
                    onPress: async () => {
                        try{
                            await submitReport({
                                targetType: 'user',
                                targetId: member.id_user,
                                reason: 'harassment',
                            })
                            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
                        } catch {
                            showAlert('Error', 'No se pudo enviar la denuncia')
                        }
                    },
                },
                {
                    text: 'Otro motivo',
                    onPress: async () => {
                        try{
                            await submitReport({
                                targetType: 'user',
                                targetId: member.id_user,
                                reason: 'other',
                            })
                            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
                        } catch {
                            showAlert('Error', 'No se pudo enviar la denuncia.')
                        }
                    },
                },
            ]
        )
    }

    const handleBlockMember = (member) => {
        showAlert(
            'Bloquear usuario',
            `¿Quieres bloquear a ${member.name || 'este usuario'}?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Bloquear',
                    style: 'destructive',
                    onPress: async () => {
                        try{
                            await blockUser(member.id_user)
                            showAlert('Usuario bloqueado', 'Puedes desbloquearlo desde la lista de bloqueados.')
                        } catch {
                            showAlert('Error', 'No se pudo bloquear al usuario')
                        }
                    }
                }
            ]
        )
    }

    const handleDeleteCollection = (colId, isOwner) => {
        showAlert('Eliminar colección', '¿Eliminar esta colección del grupo?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar', style: 'destructive', onPress: async () => {
                    try {
                        if (isOwner) {
                            await deleteCollection(colId)
                        } else {
                            await deleteGroupCollection(colId)
                        }
                        loadCollections()
                    } catch { showAlert('Error', 'No se pudo eliminar') }
                }
            },
        ])
    }

    const others = (group?.members || []).filter(m => m.id_user !== user?.id)
    async function depart(successor) {
        setLeaving(true)
        try {
            await leaveGroup(id, { delete_empty: !others.length, successor_id: successor?.id_user })
            const cached = await getOfflineList(user.id, 'collection')
            const summaries = await getOfflineList(user.id, 'collection-summary')
            await Promise.all([
                ...['group', 'group-summary', 'groups-collections', 'groups.collection'].map(type => removeOfflineData(user.id, type, id)),
                ...cached.filter(c => String(c.collection?.id_group) === String(id)).map(c =>
                    removeOfflineData(user.id, 'collection', c.collection._id || c.collection.id)),
                ...summaries.filter(c => String(c.id_group) === String(id)).map(c =>
                    removeOfflineData(user.id, 'collection-summary', c._id || c.id)),
            ])
            navigation.goBack()
        } catch (err) {
            showAlert('Salir del grupo', err.response?.data?.message || 'No se pudo salir. Inténtalo de nuevo.')
            loadAll()
        } finally { setLeaving(false) }
    }
    function confirmDeparture(successor) {
        setChoosingSuccessor(false)
        const message = !others.length
            ? 'Eres la última persona. Se eliminará el grupo y sus colecciones volverán a ser personales para sus propietarios.'
            : (successor ? successor.name + ' pasará a administrar el grupo. ' : '') + 'Perderás el acceso compartido a sus colecciones.'
        showAlert('Salir de ' + group.name, message, [
            { text: 'Cancelar', style: 'cancel' },
            { text: others.length ? 'Salir' : 'Eliminar grupo y salir', style: 'destructive', onPress: () => depart(successor) },
        ])
    }
    const handleDeleteGroup = () => {
        showAlert('Eliminar grupo', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar', style: 'destructive', onPress: async () => {
                    try { await deleteGroup(id); navigation.goBack() }
                    catch { showAlert('Error', 'No se pudo eliminar') }
                }
            },
        ])
    }

    const handleReportGroup = () => {
        showAlert(
            'Denunciar grupo',
            'Selecciona el motivo de la denuncia.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Acoso o abuso',
                    onPress: async () => {
                        try {
                            await submitReport({
                                targetType: 'group',
                                targetId: id,
                                reason: 'harassment',
                            })
                            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
                        } catch {
                            showAlert('Error', 'No se pudo enviar la denuncia.')
                        }
                    },
                },
                {
                    text: 'Otro motivo',
                    onPress: async () => {
                        try {
                            await submitReport({
                                targetType: 'group',
                                targetId: id,
                                reason: 'other',
                            })
                            showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
                        } catch {
                            showAlert('Error', 'No se pudo enviar la denuncia.')
                        }
                    },
                },
            ]
        )
    }

    if (loading) return <LoadingSkeleton variant='collection' count={3} />

    const isAdmin = myPermission === 'admin'
    const canManageCollections = myPermission === 'admin' || myPermission === 'editor'

    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={22} color={colors.text} />
                </TouchableOpacity>
                <Text style={styles.title} numberOfLines={1}>{group?.name}</Text>
                <SongMenu label="Opciones del grupo" actions={[
                    ...(group?.id_user !== user?.id ? [{ title: 'Denunciar grupo', icon: 'flag-outline', run: handleReportGroup }] : []),
                    { title: 'Salir del grupo', icon: 'exit-outline', disabled: !isOnline || leaving,
                        run: () => others.length && !others.some(m => m.permission === 'admin') ? setChoosingSuccessor(true) : confirmDeparture() },
                    ...(group?.id_user === user?.id && others.length ? [{ title: 'Eliminar grupo', icon: 'trash-outline', danger: true,
                        disabled: !isOnline, run: handleDeleteGroup }] : []),
                ]} />
            </View>

            {/* Tabs */}
            <View style={styles.tabBar}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'collections' && styles.tabActive]}
                    onPress={() => setActiveTab('collections')}
                >
                    <Ionicons name="albums-outline" size={16} color={activeTab === 'collections' ? colors.primary : colors.textMuted} />
                    <Text style={[styles.tabText, activeTab === 'collections' && styles.tabTextActive]}>
                        Colecciones
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'members' && styles.tabActive]}
                    onPress={() => setActiveTab('members')}
                >
                    <Ionicons name="people-outline" size={16} color={activeTab === 'members' ? colors.primary : colors.textMuted} />
                    <Text style={[styles.tabText, activeTab === 'members' && styles.tabTextActive]}>
                        Miembros
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Collections tab */}
            {activeTab === 'collections' && (
                <>
                    <View style={styles.subHeader}>
                        <Text style={styles.subHeaderText}>
                            {collections.length} colección(es)
                        </Text>

                        {canManageCollections && (
                            <TouchableOpacity
                                style={[
                                    styles.addMemberBtn,
                                    (!isOnline || assigningCollectionId !== null) &&
                                        styles.disabledAction,
                                ]}
                                onPress={openAddCollectionModal}
                                disabled={!isOnline || assigningCollectionId !== null}
                                accessibilityRole='button'
                                accessibilityLabel='Agregar una colección al grupo'
                            >
                                <Ionicons
                                    name="add-circle-outline"
                                    size={18}
                                    color={colors.primary}
                                />
                                <Text style={styles.addMemberText}>Agregar</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <FlatList
                        data={collections}
                        keyExtractor={(item) => String(item._id || item.id)}
                        renderItem={({ item }) => (
                            <View style={styles.collectionRow}>
                                <View style={{ flex: 1 }}>
                                    <CollectionCard
                                        collection={item}
                                        onPress={() => navigation.navigate('CollectionDetail', { id: item._id || item.id })}
                                    />
                                </View>
                                {isAdmin && (
                                    <TouchableOpacity
                                        style={[styles.deleteBtn, !isOnline && styles.disabledAction]}
                                        onPress={() => handleDeleteCollection(item._id || item.id, item.id_user === user?.id)}
                                        disabled={!isOnline}
                                    >
                                        <Ionicons name="trash-outline" size={20} color={colors.error} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}
                        contentContainerStyle={styles.list}
                        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
                        ListEmptyComponent={
                            <EmptyState
                                icon="albums-outline"
                                title="Sin colecciones"
                                message={
                                    canManageCollections
                                        ? 'Agrega una de tus colecciones personales a este grupo.'
                                        : 'Aún no hay colecciones en este grupo.'
                                }
                                actionLabel={
                                    canManageCollections ? 'Agregar colección' : undefined
                                }
                                onAction={
                                    canManageCollections ? openAddCollectionModal : undefined
                                }
                            />
                        }
                    />
                </>
            )}

            {/* Members tab */}
            {activeTab === 'members' && (
                <>
                    <View style={styles.subHeader}>
                        <Text style={styles.subHeaderText}>{group?.members?.length || 0} miembro(s)</Text>
                        {isAdmin && (
                            <TouchableOpacity 
                                style={[styles.addMemberBtn, !isOnline && styles.disabledAction]} 
                                onPress={() => setShowAdd(true)} 
                                disabled={!isOnline}    
                            >
                                <Ionicons name="person-add-outline" size={16} color={colors.primary} />
                                <Text style={styles.addMemberText}>Invitar</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                    <FlatList
                        ListFooterComponent={isAdmin && group?.invitations?.length ? <View>
                            <Text style={styles.subHeaderText}>Invitaciones pendientes</Text>
                            {group.invitations.map(invite => <View key={invite.id} style={styles.memberRow}>
                                <Text style={[styles.memberName, styles.memberInfo]}>{invite.name} · {PERM_LABELS[invite.permission__name]}</Text>
                                <TouchableOpacity disabled={!isOnline} onPress={async () => {
                                    try { await resolveInvitation(id, invite.id, 'cancel'); await loadAll() }
                                    catch (err) { showAlert('Invitación', err.response?.data?.message || 'No se pudo cancelar') }
                                }}><Text style={styles.addMemberText}>Cancelar</Text></TouchableOpacity>
                            </View>)}
                        </View> : null}
                        data={group?.members || []}
                        keyExtractor={(item) => String(item.id_user)}
                        renderItem={({ item }) => {
                            const ps = permissionStyles[item.permission] || {
                                bg: colors.border,
                                text: colors.textSecondary,
                            }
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
                                    {String(item.id_user) !== String(user?.id) && (
                                        <View style={styles.memberActions}>
                                            <TouchableOpacity
                                                onPress={() => handleReportMember(item)}
                                                style={styles.iconBtn}
                                                accessibilityRole="button"
                                                accessibilityLabel={`Denunciar a ${item.name || 'usuario'}`}
                                            >
                                                <Ionicons name="flag-outline" size={20} color={colors.error} />
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                onPress={() => handleBlockMember(item)}
                                                style={styles.iconBtn}
                                                accessibilityRole="button"
                                                accessibilityLabel={`Bloquear a ${item.name || 'usuario'}`}
                                            >
                                                <Ionicons name="ban-outline" size={20} color={colors.error} />
                                            </TouchableOpacity>

                                            {isAdmin && (
                                                <>
                                                    <TouchableOpacity
                                                        onPress={() => openEditPerm(item)}
                                                        style={[styles.iconBtn, !isOnline && styles.disabledAction]}
                                                        disabled={!isOnline}
                                                    >
                                                        <Ionicons name ="shield-outline" size={22} color={colors.primary} />
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        onPress={() => handleRemoveMember(item.id_user)}
                                                        style={[styles.iconBtn, !isOnline && styles.disabledAction]}
                                                    >
                                                        <Ionicons name="remove-circle" size={22} color={colors.error} />
                                                    </TouchableOpacity>
                                                </>
                                            )}
                                        </View>
                                    )}
                                </View>
                            )
                        }}
                        contentContainerStyle={styles.list}
                        ItemSeparatorComponent={() => <View style={styles.separator} />}
                        ListEmptyComponent={
                            <EmptyState
                                icon="people-outline"
                                title="Sin miembros"
                                message="Invita a otras personas para colaborar en este grupo."
                                actionLabel={isAdmin ? 'Invitar miembro' : undefined}
                                onAction={isAdmin ? () => setShowAdd(true) : undefined}
                            />
                        }
                    />
                </>
            )}

            {/* Edit permission modal */}
            <Modal visible={showEditPerm} transparent animationType="slide">
                <View style={styles.overlay}>
                    <View style={styles.sheet}>
                        <Text style={styles.sheetTitle}>Cambiar permiso</Text>
                        <Text style={styles.fieldLabel}>{editingMember?.name}</Text>
                        <View style={styles.permRow}>
                            {PERMISSIONS.map((p) => (
                                <TouchableOpacity
                                    key={p}
                                    style={[styles.permOption, editPerm === p && styles.permOptionActive, !isOnline && styles.disabledAction]}
                                    onPress={() => setEditPerm(p)}
                                    disabled={!isOnline}
                                >
                                    <View style={styles.permOptionContent}>
                                        <Text style={[styles.permOptionText, editPerm === p && styles.permOptionTextActive]}>
                                            {PERM_LABELS[p]}
                                        </Text>
                                        <Text style={[styles.permOptionDescription, editPerm === p && styles.permOptionTextActive]}>
                                            {PERM_DESCRIPTIONS[p]}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TouchableOpacity style={[styles.btnPrimary, !isOnline && styles.disabledAction]} onPress={handleUpdatePermission} disabled={savingPerm || !isOnline} activeOpacity={0.85}>
                            {savingPerm ? <ActivityIndicator color={colors.primaryText} /> : <Text style={styles.btnPrimaryText}>Guardar</Text>}
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.btnCancel} onPress={() => setShowEditPerm(false)}>
                            <Text style={styles.btnCancelText}>Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal visible={choosingSuccessor} transparent onRequestClose={() => setChoosingSuccessor(false)}>
                <View style={styles.overlay}><View style={[styles.sheet, { maxHeight: '80%' }]}>
                    <Text style={styles.sheetTitle}>Elige quién administrará el grupo</Text>
                    <FlatList data={others} keyExtractor={m => String(m.id_user)} renderItem={({ item }) =>
                        <TouchableOpacity style={styles.memberRow} onPress={() => confirmDeparture(item)}>
                            <Text style={styles.memberName}>{item.name}</Text>
                        </TouchableOpacity>} />
                    <TouchableOpacity style={styles.btnCancel} onPress={() => setChoosingSuccessor(false)}><Text style={styles.btnCancelText}>Cancelar</Text></TouchableOpacity>
                </View></View>
            </Modal>

            {/* Add member modal */}
            <Modal visible={showAdd} transparent animationType="slide">
                <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
                    <View style={styles.overlay}>
                        <View style={styles.sheet}>
                            <Text style={styles.sheetTitle}>Invitar al grupo</Text>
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
                                        style={[
                                            styles.permOption,
                                            newPerm === p && styles.permOptionActive,
                                            (!isOnline || adding) && styles.disabledAction,
                                        ]}
                                        onPress={() => setNewPerm(p)}
                                        disabled={adding || !isOnline}
                                        accessibilityRole="radio"
                                        accessibilityState={{ selected: newPerm === p }}
                                    >
                                        <View style={styles.permOptionContent}>
                                            <Text
                                                style={[
                                                    styles.permOptionText,
                                                    newPerm === p && styles.permOptionTextActive,
                                                ]}
                                            >
                                                {PERM_LABELS[p]}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.permOptionDescription,
                                                    newPerm === p && styles.permOptionTextActive,
                                                ]}
                                            >
                                                {PERM_DESCRIPTIONS[p]}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <TouchableOpacity style={styles.btnPrimary} onPress={handleAddMember} disabled={adding} activeOpacity={0.85}>
                                {adding ? <ActivityIndicator color={colors.primaryText} /> : <Text style={styles.btnPrimaryText}>Enviar invitación</Text>}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.btnCancel} onPress={() => { setShowAdd(false); setNewEmail('') }}>
                                <Text style={styles.btnCancelText}>Cancelar</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            <Modal
                visible={showAddCollection}
                transparent
                animationType="slide"
                onRequestClose={() => setShowAddCollection(false)}
            >
                <View style={styles.overlay}>
                    <View style={styles.sheet}>
                        <Text style={styles.sheetTitle}>Agregar colección al grupo</Text>

                        {loadingAvailableCollections ? (
                            <ActivityIndicator
                                size="large"
                                color={colors.primary}
                                style={{ paddingVertical: spacing.lg }}
                            />
                        ) : availableCollections.length === 0 ? (
                            <View style={styles.emptyModal}>
                                <Ionicons
                                    name="albums-outline"
                                    size={40}
                                    color={colors.border}
                                />
                                <Text style={styles.emptyModalText}>
                                    No tienes colecciones personales disponibles
                                </Text>
                            </View>
                        ) : (
                            <FlatList
                                data={availableCollections}
                                keyExtractor={(item) =>
                                    String(item._id || item.id)
                                }
                                renderItem={({ item }) => {
                                    const collectionId = item._id || item.id
                                    const isAssigning =
                                        assigningCollectionId === String(collectionId)

                                    return (
                                        <TouchableOpacity
                                            style={[
                                                styles.collectionOption,
                                                assigningCollectionId !== null &&
                                                    styles.disabledAction,
                                            ]}
                                            onPress={() =>
                                                handleAddCollectionToGroup(item)
                                            }
                                            disabled={assigningCollectionId !== null}
                                            activeOpacity={0.7}
                                        >
                                            <View style={styles.collectionOptionIcon}>
                                                <Ionicons
                                                    name="albums-outline"
                                                    size={18}
                                                    color={colors.primary}
                                                />
                                            </View>

                                            <Text
                                                style={styles.collectionOptionText}
                                                numberOfLines={1}
                                            >
                                                {item.name}
                                            </Text>

                                            {isAssigning ? (
                                                <ActivityIndicator
                                                    size="small"
                                                    color={colors.primary}
                                                />
                                            ) : (
                                                <Ionicons
                                                    name="chevron-forward"
                                                    size={16}
                                                    color={colors.textMuted}
                                                />
                                            )}
                                        </TouchableOpacity>
                                    )
                                }}
                                ItemSeparatorComponent={() => (
                                    <View style={styles.groupSeparator} />
                                )}
                                style={styles.groupList}
                            />
                        )}

                        {!isOnline && (
                            <Text style={styles.offlineMessage}>
                                Agregar colecciones requiere conexión a internet.
                            </Text>
                        )}

                        <TouchableOpacity
                            style={styles.btnCancel}
                            onPress={() => setShowAddCollection(false)}
                        >
                            <Text style={styles.btnCancelText}>Cerrar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
    header: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
        paddingTop: 52, paddingBottom: spacing.md, paddingHorizontal: spacing.md,
        borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm,
    },
    iconBtn: { padding: spacing.xs },
    title: { flex: 1, fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    tabBar: {
        flexDirection: 'row', backgroundColor: colors.surface,
        borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    tab: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: spacing.sm, gap: 6, borderBottomWidth: 2, borderBottomColor: 'transparent',
    },
    tabActive: { borderBottomColor: colors.primary },
    tabText: { fontSize: 14, fontFamily: 'SpaceGroteskMedium', color: colors.textMuted },
    tabTextActive: { color: colors.primary },
    subHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.background,
    },
    subHeaderText: { fontFamily: 'SpaceGrotesk', fontSize: 13, color: colors.textSecondary },
    addMemberBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    addMemberText: { fontSize: 14, fontFamily: 'SpaceGroteskMedium', color: colors.primary },
    list: { flexGrow: 1, padding: spacing.md, paddingBottom: 40 },
    collectionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    deleteBtn: { padding: spacing.sm },
    collectionOption: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: spacing.md,
        gap: spacing.md,
    },
    collectionOptionIcon: {
        width: 36,
        height: 36,
        borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    collectionOptionText: {
        flex: 1,
        fontSize: 15,
        fontFamily: 'SpaceGroteskMedium',
        color: colors.text,
},
    memberRow: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface,
        paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: spacing.md,
    },
    memberAvatar: {
        width: 40, height: 40, borderRadius: radius.full,
        backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    },
    memberAvatarText: { fontSize: 16, fontFamily: 'SpaceGroteskBold', color: colors.primary },
    memberInfo: { flex: 1 },
    memberName: { fontSize: 14, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    permBadge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3 },
    permText: { fontSize: 12, fontFamily: 'SpaceGroteskBold' },
    memberActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: spacing.md + 40 + spacing.md },
    empty: { alignItems: 'center', paddingTop: 80, gap: spacing.sm },
    emptyTitle: { fontSize: 17, fontFamily: 'SpaceGroteskMedium', color: colors.textSecondary },
    emptyText: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textMuted, textAlign: 'center' },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
        backgroundColor: colors.surface, borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.md,
    },
    sheetTitle: { fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    fieldLabel: { fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    sheetInput: {
        height: 50, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md,
        paddingHorizontal: spacing.md, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text, backgroundColor: colors.background,
    },
    permRow: { flexDirection: 'row', gap: spacing.xs },
    permOption: {
        flex: 1,
        minHeight: 68,
        paddingHorizontal: spacing.xs,
        paddingVertical: spacing.sm,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
    permOptionActive: { backgroundColor: colors.primaryFill, borderColor: colors.primary },
    permOptionContent: { alignItems: 'center', gap: 3 },
    permOptionText: { fontSize: 13, fontFamily: 'SpaceGroteskBold', color: colors.text },
    permOptionDescription: {
        fontFamily: 'SpaceGrotesk', fontSize: 10,
        lineHeight: 13,
        textAlign: 'center',
        color: colors.textSecondary,
    },
    permOptionTextActive: { color: colors.primaryText },
    btnPrimary: {
        height: 52, borderRadius: radius.full, backgroundColor: colors.primaryFill,
        alignItems: 'center', justifyContent: 'center', ...shadow.primary,
    },
    btnPrimaryText: { color: colors.primaryText, fontSize: 16, fontFamily: 'SpaceGroteskBold' },
    btnCancel: { height: 48, alignItems: 'center', justifyContent: 'center' },
    btnCancelText: { fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.textSecondary },
    disabledAction: {
        opacity: 0.45,
    },
})
