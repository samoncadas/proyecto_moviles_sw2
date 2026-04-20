import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useAuth } from '../../store/authStore'
import { logout } from '../../services/auth'
import { colors, spacing, radius, shadow } from '../../styles/theme'

export default function Profile() {
    const { user, singOut } = useAuth()
    const router = useRouter()

    const handleLogout = () => {
        Alert.alert('Cerrar sesión', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Salir', style: 'destructive',
                onPress: async () => {
                    try { await logout() } catch {}
                    singOut()
                    router.replace('/(auth)/login')
                },
            },
        ])
    }

    const initial = user?.name?.charAt(0)?.toUpperCase() || '?'

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Perfil</Text>
            </View>

            {/* Avatar card */}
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

            {/* Actions */}
            <View style={styles.actionsCard}>
                <TouchableOpacity style={styles.actionRow} onPress={handleLogout} activeOpacity={0.7}>
                    <View style={styles.actionIconRed}>
                        <Ionicons name="log-out-outline" size={20} color={colors.error} />
                    </View>
                    <Text style={styles.actionTextRed}>Cerrar sesión</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </TouchableOpacity>
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { backgroundColor: colors.white, paddingTop: 56, paddingBottom: spacing.md, paddingHorizontal: spacing.md, ...shadow.sm },
    title: { fontSize: 26, fontWeight: '700', color: colors.text },
    avatarCard: {
        backgroundColor: colors.white, margin: spacing.md, borderRadius: radius.lg,
        padding: spacing.xl, alignItems: 'center', ...shadow.sm,
    },
    avatarCircle: {
        width: 80, height: 80, borderRadius: radius.full,
        backgroundColor: colors.primary, alignItems: 'center',
        justifyContent: 'center', marginBottom: spacing.md, ...shadow.primary,
    },
    avatarInitial: { fontSize: 32, fontWeight: '700', color: colors.white },
    userName: { fontSize: 20, fontWeight: '700', color: colors.text },
    userEmail: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    roleBadge: {
        marginTop: spacing.sm, backgroundColor: colors.primaryLight,
        borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    },
    roleText: { fontSize: 13, fontWeight: '600', color: colors.primary },
    actionsCard: {
        backgroundColor: colors.white, marginHorizontal: spacing.md,
        borderRadius: radius.lg, ...shadow.sm, overflow: 'hidden',
    },
    actionRow: {
        flexDirection: 'row', alignItems: 'center',
        padding: spacing.md, gap: spacing.md,
    },
    actionIconRed: {
        width: 36, height: 36, borderRadius: radius.sm,
        backgroundColor: '#FEE2E2', alignItems: 'center', justifyContent: 'center',
    },
    actionTextRed: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.error },
})
