import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { useAuth } from '../../store/authStore'
import { useAccessibility } from '../../store/accessibilityStore'
import { logout } from '../../services/auth'
import { colors, spacing, radius, shadow } from '../../styles/theme'

export default function Profile() {
    const { user, singOut } = useAuth()
    const { fontScale, canIncreaseFontSize, canDecreaseFontSize, increaseFontSize, decreaseFontSize, resetFontSize } = useAccessibility()
    const navigation = useNavigation()

    const handleLogout = () => {
        Alert.alert('Cerrar sesión', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Salir', style: 'destructive',
                onPress: async () => {
                    try { await logout() } catch {}
                    singOut()
                    navigation.reset({ index: 0, routes: [{ name: 'Login' }] })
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
    accessibilityCard: {
        backgroundColor: colors.white, marginHorizontal: spacing.md, marginBottom: spacing.md,
        borderRadius: radius.lg, padding: spacing.md, ...shadow.sm,
    },
    accessibilityHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    accessibilityIcon: { width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
    accessibilityInfo: { flex: 1 },
    accessibilityTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
    accessibilityDescription: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    fontControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, marginTop: spacing.md },
    fontButton: { width: 44, height: 44, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    fontButtonDisabled: { backgroundColor: colors.background },
    fontScaleButton: { minWidth: 76, height: 44, alignItems: 'center', justifyContent: 'center' },
    fontScaleText: { fontSize: 18, fontWeight: '700', color: colors.primary },
    accessibilityRange: { fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: spacing.sm },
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
