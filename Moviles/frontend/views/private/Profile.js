import ReportDetail from '../../components/ReportDetail'
import SongMenu from '../../components/SongMenu'
import { useUserModeration } from '../../services/useUserModeration'
import { useInvitations } from '../../store/invitationStore'
import { useFeedback } from '../../store/feedbackStore'
import { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Linking, FlatList, Modal, Switch, ScrollView } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { useAuth } from '../../store/authStore'
import { useAccessibility } from '../../store/accessibilityStore'
import { deleteAccount, logout, acceptTerms } from '../../services/auth'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import EncoreAlert from '../../components/EncoreAlert'
import { getBlockedUsers, unblockUser, getModerationReports, updateModerationReport, removeReportedContent } from '../../services/moderation'

export default function Profile() {
    const moderation = useUserModeration()
    const { showAlert, showToast } = useFeedback()
    const { user, token, singIn, singOut } = useAuth()
    const { fontScale, canIncreaseFontSize, canDecreaseFontSize, increaseFontSize, decreaseFontSize, resetFontSize } = useAccessibility()
    const navigation = useNavigation()
    const [blockedUsers, setBlockedUsers] = useState([])
    const [blockedModalVisible, setBlockedModalVisible] = useState(false)
    const [loadingBlockedUsers, setLoadingBlockedUsers] = useState(false)
    const [moderationReports, setModerationReports] = useState([])
    const [detailReport, setDetailReport] = useState(null)
    const [reportsModalVisible, setReportsModalVisible] = useState(false)
    const { items: invitations, error: invitationError, refresh, respond } = useInvitations()
    const [responding, setResponding] = useState(null)
    async function answer(invite, action) {
        setResponding(invite.id)
        try {
            await respond(invite, action)
            showToast(action === 'accept' ? 'Ya perteneces al grupo' : 'Invitación rechazada', invite.group)
        } catch (err) { showAlert('Invitación', err.response?.data?.message || 'No se pudo responder. Inténtalo de nuevo.') }
        finally { setResponding(null) }
    }
    const [expandedSection, setExpandedSection] = useState(null)
    const [showLogoutAlert, setShowLogoutAlert] = useState(false)
    const { colors, isDark, toggleTheme } = useTheme()
    const styles = createStyles(colors)
    

    const openModerationReports = async () => {
        try{
            const reports = await getModerationReports()
            setModerationReports(reports)
            setDetailReport(null)
            setReportsModalVisible(true)
        } catch {
            showAlert('Error', 'No se pudo cargar la cola de denuncias')
        }
    }

    const handleUpdateReport = async (reportId, status) => {
        try{
            await updateModerationReport(reportId, status)
            setModerationReports((current) =>
                current.map((report) =>
                    report.id === reportId ? { ...report, status } : report        
                )
            )
        } catch {
            showAlert('Error', 'No se pudo actualizar la denuncia.')
        }
    }

    const handleRemoveReportedContent = (report) => {
        const contentName =
            report.target_type === 'song' 
                ? 'la canción'
                : report.target_type === 'collection'
                    ? 'la colección'
                    : 'el grupo y sus colecciones compartidas'

        showAlert(
            'Retirar contenido',
            `Esto eliminará permanentemente ${contentName}. ¿Continuar?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Retirar',
                    style: 'destructive',
                    onPress: async () => {
                        try{
                            await removeReportedContent(report.id)
                            setModerationReports((current) =>
                                current.map((item) =>
                                    item.id === report.id
                                        ? { ...item, status: 'actioned' }
                                        : item
                                )
                            )
                            showAlert('Contenido retirado', 'La denuncia quedó atendida.')
                        } catch (error) {
                            showAlert(
                                'Error',
                                error.response?.data?.message ||
                                    'No se pudo retirar el contenido.'
                            )
                        }
                    }
                }
            ]
        )
    }

    const openBlockedUsers = async () => {
        setLoadingBlockedUsers(true)
        try{
            const users = await getBlockedUsers()
            setBlockedUsers(users)
            setBlockedModalVisible(true)
        } catch {
            showAlert('Error', 'No se pudo cargar la lista de bloqueados')
        } finally {
            setLoadingBlockedUsers(false)
        }
    }

    const handleUnblockUser = (blockedUser) => {
        showAlert(
            'Desbloquear usuario',
            `¿Quieres desbloquear a ${blockedUser.name}?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Desbloquear',
                    onPress: async () => {
                        try{
                            await unblockUser(blockedUser.id)
                            setBlockedUsers((current) => 
                            current.filter(
                                (item) => String(item.id) !== String(blockedUser.id)
                            ))
                        } catch {
                            showAlert('Error', 'No se pudo desbloquear al usuario')
                        }
                    }
                }
            ]
        )
    }

    const handleLogout= () => {
        setShowLogoutAlert(true)
    }

    const handleLogoutSelection = async (index) => {
        setShowLogoutAlert(false)

        if(index !== 1) return

        try{
            await logout()
        } catch{

        }

        singOut()
        navigation.reset({index: 0, routes: [{ name: 'Login' }]})
    }

    const handleAcceptTerms = () => {
        showAlert(
            'Términos de uso',
            'Debes aceptar los términos de uso para modificar canciones, colecciones y grupos.',
            [
                {
                    text: 'Leer términos',
                    onPress: () => Linking.openURL('https://api.chikirock.baby/terms'),
                },
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Aceptar',
                    onPress: async () => {
                        try{
                            const result = await acceptTerms()
                            singIn(
                                { ...user, terms_accepted_at: result.terms_accepted_at },
                                token
                            )
                            showToast('Listo', 'Aceptaste los términos de uso.')
                        } catch {
                            showAlert('Error', 'No se pudieron guardar los términos.')
                        }
                    },
                },
            ]
        )
    }

    const handleDeleteAccount = () => {
        showAlert(
            'Eliminar cuenta',
            'Esta acción es permanente. Se eliminarán tus colecciones privadas. Si quedan otras cuentas, tus canciones publicadas seguirán en el catálogo sin vinculación con tu cuenta. Los grupos con otros integrantes pasarán a un administrador o al miembro más antiguo; los grupos sin otros integrantes y sus colecciones se eliminarán. Si no existe otro usuario, se eliminarán tus canciones, colecciones personales y grupos. También se eliminarán los cambios que aún no se hayan sincronizado.',
            [
                { text: 'Cancelar', style: 'cancel'},
                {
                    text: 'Eliminar cuenta',
                    style: 'destructive',
                    onPress: async () => {
                        try{
                            const result = await deleteAccount(user?.id)
                            singOut()
                            navigation.reset({
                                index: 0,
                                routes: [{ name: 'Login' }],
                            })
                            showAlert(result.pending ? 'Eliminación en curso' : 'Cuenta eliminada', result.message)
                        } catch(error){
                            showAlert(
                                'No se pudo eliminar',
                                error.response?.data?.message ||
                                    'Inténtalo de nuevo cuando tengas conexión.'
                            )
                        }
                    }
                }
            ]
        )
    }

    const initial = user?.name?.charAt(0)?.toUpperCase() || '?'
    const toggleSection = (section) => {
        setExpandedSection((current) => current === section ? null : section)
    }

    const renderSectionHeader = (section, title, description, icon) => {
        const expanded = expandedSection === section

        return (
            <TouchableOpacity
                style={styles.sectionHeader}
                onPress={() => toggleSection(section)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
            >
                <View style={styles.sectionIcon}>
                    <Ionicons name={icon} size={20} color={colors.primary} />
                </View>
                <View style={styles.sectionInfo}>
                    <Text style={styles.sectionTitle}>{title}</Text>
                    <Text style={styles.sectionDescription}>{description}</Text>
                </View>
                <Ionicons
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.textMuted}
                />
            </TouchableOpacity>
        )
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Perfil</Text>

                {showLogoutAlert && (
                    <EncoreAlert
                        title="¿Cerrar sesión?"
                        message="Tus canciones descargadas seguirán en este dispositivo para cuando vuelvas a entrar con tu cuenta."
                        buttons={[
                            { text: 'Seguir en Encore', style: 'cancel'},
                            { text: 'Cerrar sesión'},
                        ]}
                        onSelect={handleLogoutSelection}
                        onCancel={() => setShowLogoutAlert(false)}
                    />
                )}
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.avatarCard}>
                <View style={styles.avatarCircle}>
                    <Text style={styles.avatarInitial}>{initial}</Text>
                </View>
                <Text style={styles.userName}>{user?.name}</Text>
                <Text style={styles.userEmail}>{user?.email}</Text>
                {user?.role && (
                    <View style={styles.roleBadge}>
                        <Text style={styles.roleText}>{user.role}</Text>
                    </View>
                )}
            </View>

            <View style={styles.accordionCard}>
                {renderSectionHeader('invitations', 'Invitaciones a grupos', invitations.length + ' pendientes', 'mail-outline')}
                {expandedSection === 'invitations' && <View style={styles.sectionContent}>
                    {invitationError ? <TouchableOpacity onPress={refresh}><Text style={{ color: colors.primary }}>No se pudieron actualizar. Reintentar</Text></TouchableOpacity>
                        : invitations.length === 0 && <Text style={{ color: colors.textSecondary }}>No tienes invitaciones pendientes.</Text>}
                    {invitations.map(invite => <View key={invite.id} style={{ gap: 6, paddingVertical: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={[styles.accessibilityTitle, { flex: 1 }]}>{invite.group}</Text>
                            <SongMenu label={'Opciones de ' + invite.sender_name} actions={[
                                { title: 'Denunciar usuario', icon: 'flag-outline', run: () => moderation.report(invite.sender, invite.sender_name, { type: 'invitation', id: invite.id }) },
                                { title: 'Bloquear usuario', icon: 'ban-outline', run: () => moderation.block(invite.sender, invite.sender_name, refresh) },
                            ]} />
                        </View>
                        <Text style={styles.accessibilityDescription}>{invite.sender_name} te invita como {{ admin: 'administrador', editor: 'editor', reader: 'lector' }[invite.permission]}.</Text>
                        <View style={{ flexDirection: 'row', gap: 24 }}>{[['accept', 'Aceptar'], ['reject', 'Rechazar']].map(([action, label]) =>
                            <TouchableOpacity key={action} disabled={responding !== null} onPress={() => answer(invite, action)} style={{ paddingVertical: 8 }}>
                                <Text style={{ color: colors.primary }}>{label}</Text>
                            </TouchableOpacity>)}</View>
                    </View>)}
                </View>}
            </View>

            <View style={styles.accordionCard}>
                {renderSectionHeader('preferences', 'Preferencias', 'Apariencia y lectura', 'options-outline')}
                {expandedSection === 'preferences' && <View style={styles.sectionContent}>
            <View style={styles.accessibilityCard}>
                <View style={styles.accessibilityHeading}>
                    <View style={styles.accessibilityIcon}>
                        <Ionicons name="text-outline" size={20} color={colors.primary} />
                    </View>
                    <View style={styles.accessibilityInfo}>
                        <Text style={styles.accessibilityTitle}>Tamaño de letra</Text>
                        <Text style={styles.accessibilityDescription}>Ajusta el tamaño al leer las canciones</Text>
                    </View>
                </View>
                <View style={styles.fontControls}>
                    <TouchableOpacity
                        style={[styles.fontButton, !canDecreaseFontSize && styles.fontButtonDisabled]}
                        onPress={decreaseFontSize}
                        disabled={!canDecreaseFontSize}
                        accessibilityRole="button"
                        accessibilityLabel="Disminuir tamaño de letra"
                    >
                        <Ionicons name="remove" size={22} color={canDecreaseFontSize ? colors.primary : colors.textMuted} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.fontScaleButton} onPress={resetFontSize} accessibilityRole="button" accessibilityLabel="Restablecer tamaño de letra">
                        <Text style={styles.fontScaleText}>{Math.round(fontScale * 100)}%</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.fontButton, !canIncreaseFontSize && styles.fontButtonDisabled]}
                        onPress={increaseFontSize}
                        disabled={!canIncreaseFontSize}
                        accessibilityRole="button"
                        accessibilityLabel="Aumentar tamaño de letra"
                    >
                        <Ionicons name="add" size={22} color={canIncreaseFontSize ? colors.primary : colors.textMuted} />
                    </TouchableOpacity>
                </View>
                <Text style={styles.accessibilityRange}>Mínimo 80% · Máximo 160% · Toca el porcentaje para restablecer</Text>
            </View>
            <View style={styles.actionRow}>
                <View style={[styles.actionIconRed, { backgroundColor: colors.primaryLight }]}>
                    <Ionicons name={isDark ? 'moon' : 'sunny'} size={20} color={colors.primary} />
                </View>
                <Text style={[styles.actionTextRed, { color: colors.text }]}>Modo oscuro</Text>
                <Switch
                    value={isDark}
                    onValueChange={toggleTheme}
                    trackColor={{ false: colors.border, true: colors.primary }}
                    thumbColor={colors.white}
                    accessibilityRole="switch"
                    accessibilityLabel="Activar modo oscuro"
                />
            </View>
                </View>}
            </View>

            <View style={styles.accordionCard}>
                {renderSectionHeader('privacy', 'Privacidad y seguridad', 'Términos y usuarios bloqueados', 'shield-checkmark-outline')}
                {expandedSection === 'privacy' && <View style={styles.sectionContent}>
                {!user?.terms_accepted_at && (
                    <TouchableOpacity
                        style={styles.actionRow}
                        onPress={handleAcceptTerms}
                        activeOpacity={0.7}
                    >
                        <View style={[styles.actionIconRed, { backgroundColor: colors.primaryLight }]}>
                            <Ionicons
                                name="document-text-outline"
                                size={20}
                                color={colors.primary}
                            />
                        </View>
                        <Text style={[styles.actionTextRed, { color: colors.primary }]}>
                            Aceptar términos de uso
                        </Text>
                        <Ionicons name="chevron-forward" size={16} color={colors.textMuted}/>
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    style={styles.actionRow}
                    onPress={openBlockedUsers}
                    activeOpacity={0.7}
                >
                    <View style={[styles.actionIconRed, { backgroundColor: colors.primaryLight }]}>
                        <Ionicons name="ban-outline" size={20} color={colors.primary} />
                    </View>

                    <Text style={[styles.actionTextRed, { color: colors.primary }]}>
                        Usuarios bloqueados
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </TouchableOpacity>

                </View>}
            </View>

            {user?.role === 'admin' && <View style={styles.accordionCard}>
                {renderSectionHeader('admin', 'Administración', 'Herramientas de moderación', 'shield-outline')}
                {expandedSection === 'admin' && <View style={styles.sectionContent}>
                    <TouchableOpacity
                        style={styles.actionRow}
                        onPress={openModerationReports}
                        activeOpacity={0.7}
                    >
                        <View style={[styles.actionIconRed, { backgroundColor: colors.primaryLight }]}>
                            <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary}/>
                        </View>
                        <Text style={[styles.actionTextRed, { color: colors.primary }]}>
                            Revisar denuncias
                        </Text>
                        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                </View>}
            </View>}

            <View style={styles.accordionCard}>
                {renderSectionHeader('account', 'Cuenta', 'Cerrar sesión o eliminar tu cuenta', 'person-outline')}
                {expandedSection === 'account' && <View style={styles.sectionContent}>
                <TouchableOpacity
                    style={styles.actionRow}
                    onPress={handleLogout}
                    activeOpacity={0.7}
                >
                    <View style={styles.actionIconRed}>
                        <Ionicons name="log-out-outline" size={20} color={colors.error}/>
                    </View>
                    <Text style={styles.actionTextRed}>Cerrar sesión</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted}/>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.actionRow}
                    onPress={handleDeleteAccount}
                    activeOpacity={0.7}
                >
                    <View style={styles.actionIconRed}>
                        <Ionicons name="trash-outline" size={20} color={colors.error}/>
                    </View>
                    <Text style={styles.actionTextRed}>Eliminar cuenta</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted}/>
                </TouchableOpacity>
                </View>}
            </View>

                <Modal
                    visible={blockedModalVisible}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setBlockedModalVisible(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.blockedModal}>
                            <View style={styles.blockedModalHeader}>
                                <Text style={styles.blockedModalTitle}>Usuarios bloqueados</Text>
                                <TouchableOpacity onPress={() => setBlockedModalVisible(false)}>
                                    <Ionicons name="close" size={24} color={colors.text} />
                                </TouchableOpacity>
                            </View>

                            {loadingBlockedUsers ? (
                                <Text style={styles.blockedEmpty}>Cargando...</Text>
                            ): (
                                <FlatList
                                    data={blockedUsers}
                                    keyExtractor={(item) => String(item.id)}
                                    renderItem={({ item }) => (
                                        <View style={styles.blockedRow}>
                                            <Text style={styles.blockedName}>{item.name}</Text>
                                            <TouchableOpacity
                                                onPress={() => handleUnblockUser(item)}
                                                style={styles.unblockButton}
                                            >
                                                <Text style={styles.unblockText}>Desbloquear</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    ListEmptyComponent={
                                        <Text style={styles.blockedEmpty}>
                                            No tienes usuarios bloqueados
                                        </Text>
                                    }
                                />
                            )}
                        </View>
                    </View>
                </Modal>

                <Modal
                    visible={reportsModalVisible}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setReportsModalVisible(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.blockedModal}>
                            <View style={styles.blockedModalHeader}>
                                <Text style={styles.blockedModalTitle}>Denuncias</Text>
                                <TouchableOpacity onPress={() => setReportsModalVisible(false)}>
                                    <Ionicons name="close" size={24} color={colors.text}/>
                                </TouchableOpacity>
                            </View>

                            {detailReport ? <ReportDetail report={detailReport} back={() => setDetailReport(null)} /> : <FlatList
                                data={moderationReports}
                                keyExtractor={(item) => String(item.id)}
                                renderItem={({item}) => (
                                    <View style={styles.reportCard}>
                                        <Text style={styles.reportTitle}>
                                            {item.target_type} . {item.target_id}
                                        </Text>
                                        <Text style={styles.reportText}>Motivo: {item.reason}</Text>
                                        <Text style={styles.reportText}>Estado: {item.status}</Text>
                                        <TouchableOpacity accessibilityRole="button" style={styles.unblockButton} onPress={() => setDetailReport(item)}>
                                            <Text style={styles.unblockText}>Ver detalle</Text>
                                        </TouchableOpacity>
                                        {item.details ? (
                                            <Text style={styles.reportText}>{item.details}</Text>
                                        ) : null}
                                        
                                        {(item.status === 'pending' || item.status === 'reviewed') && (
                                            <View style={styles.reportActions}>
                                                {(
                                                    item.target_type === 'song' ||
                                                    item.target_type === 'collection' ||
                                                    item.target_type === 'group'
                                                ) && (
                                                    <TouchableOpacity
                                                        style={styles.unblockButton}
                                                        onPress={() => handleRemoveReportedContent(item)}
                                                    >
                                                        <Text style={styles.unblockText}>Retirar contenido</Text>
                                                    </TouchableOpacity>
                                                )}

                                                {item.status === 'pending' && (
                                                    <>
                                                        <TouchableOpacity
                                                            style={styles.unblockButton}
                                                            onPress={() => handleUpdateReport(item.id, 'reviewed')}
                                                        >
                                                            <Text style={styles.unblockText}>Marcar revisada</Text>
                                                        </TouchableOpacity>
                                                        <TouchableOpacity
                                                            style={styles.unblockButton}
                                                            onPress={() => handleUpdateReport(item.id, 'dismissed')}
                                                        >
                                                            <Text style={styles.unblockText}>Descartar</Text>
                                                        </TouchableOpacity>
                                                    </>
                                                )}
                                            </View>
                                        )}
                                    </View>
                                )}
                                ListEmptyComponent={
                                    <Text style={styles.blockedEmpty}>No hay denuncias</Text>
                                }
                            />}
                        </View>
                    </View>
                </Modal>

            </ScrollView>
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { backgroundColor: colors.surface, paddingTop: 56, paddingBottom: spacing.md, paddingHorizontal: spacing.md, ...shadow.sm },
    title: { fontSize: 26, fontFamily: 'Righteous', color: colors.text },
    content: { paddingBottom: spacing.xl },
    avatarCard: {
        backgroundColor: colors.surface, margin: spacing.md, borderRadius: radius.lg,
        padding: spacing.xl, alignItems: 'center', ...shadow.sm,
    },
    accessibilityCard: {
        backgroundColor: colors.surface, marginHorizontal: spacing.md, marginBottom: spacing.md,
        borderRadius: radius.lg, padding: spacing.md, ...shadow.sm,
    },
    accessibilityHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    accessibilityIcon: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
    accessibilityInfo: { flex: 1 },
    accessibilityTitle: { fontSize: 16, fontFamily: 'SpaceGroteskBold', color: colors.text },
    accessibilityDescription: { fontFamily: 'SpaceGrotesk', fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    fontControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, marginTop: spacing.md },
    fontButton: { width: 44, height: 44, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    fontButtonDisabled: { backgroundColor: colors.background },
    fontScaleButton: { minWidth: 76, height: 44, alignItems: 'center', justifyContent: 'center' },
    fontScaleText: { fontSize: 18, fontFamily: 'SpaceGroteskBold', color: colors.primary },
    accessibilityRange: { fontFamily: 'SpaceGrotesk', fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm },
    avatarCircle: {
        width: 80, height: 80, borderRadius: radius.full,
        backgroundColor: colors.primaryFill, alignItems: 'center',
        justifyContent: 'center', marginBottom: spacing.md, ...shadow.primary,
    },
    avatarInitial: { fontSize: 32, fontFamily: 'SpaceGroteskBold', color: colors.primaryText },
    userName: { fontSize: 20, fontFamily: 'SpaceGroteskBold', color: colors.text },
    userEmail: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    roleBadge: {
        marginTop: spacing.sm, backgroundColor: colors.primaryLight,
        borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    },
    roleText: { fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.primary },
    accordionCard: {
        backgroundColor: colors.surface,
        marginHorizontal: spacing.md,
        marginBottom: spacing.sm,
        borderRadius: radius.lg,
        ...shadow.sm,
        overflow: 'hidden',
    },
    sectionHeader: {
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        gap: spacing.md,
    },
    sectionIcon: {
        width: 40,
        height: 40,
        borderRadius: radius.md,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionInfo: { flex: 1, gap: 3 },
    sectionTitle: { fontSize: 15, fontFamily: 'SpaceGroteskBold', color: colors.text },
    sectionDescription: { fontFamily: 'SpaceGrotesk', fontSize: 12, color: colors.textSecondary },
    sectionContent: {
        paddingHorizontal: spacing.md,
        paddingBottom: spacing.sm,
        borderTopWidth: 1,
        borderColor: colors.border,
    },
    actionsCard: {
        backgroundColor: colors.surface, marginHorizontal: spacing.md,
        borderRadius: radius.lg, ...shadow.sm, overflow: 'hidden',
    },
    actionRow: {
        flexDirection: 'row', alignItems: 'center',
        padding: spacing.md, gap: spacing.md,
    },
    actionIconRed: {
        width: 36, height: 36, borderRadius: radius.sm,
        backgroundColor: colors.roleAdminBg, alignItems: 'center', justifyContent: 'center',
    },
    actionTextRed: { flex: 1, fontSize: 15, fontFamily: 'SpaceGroteskMedium', color: colors.error },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        justifyContent: 'center',
        padding: spacing.md,
    },
    blockedModal: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.md,
        maxHeight: '70%',
    },
    blockedModalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
    },
    blockedModalTitle: {
        fontSize: 18,
        fontFamily: 'Righteous',
        color: colors.text,
    },
    blockedRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm,
        borderTopWidth: 1,
        borderColor: colors.border,
    },
    blockedName: {
        flex: 1,
        fontFamily: 'SpaceGrotesk', fontSize: 15,
        color: colors.text,
    },
    unblockButton: {
        padding: spacing.sm,
    },
    unblockText: {
        color: colors.primary,
        fontFamily: 'SpaceGroteskMedium',
    },
    blockedEmpty: {
        color: colors.textSecondary,
        textAlign: 'center',
        padding: spacing.lg,
    },
    reportCard: {
        paddingVertical: spacing.sm,
        borderTopWidth: 1,
        borderColor: colors.border,
        gap: spacing.xs,
    },
    reportTitle: {
        fontSize: 15,
        fontFamily: 'SpaceGroteskBold',
        color: colors.text,
    },
    reportText: {
        fontFamily: 'SpaceGrotesk', fontSize: 13,
        color: colors.textSecondary,
    },
    reportActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
    },
})
