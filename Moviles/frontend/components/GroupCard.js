import { TouchableOpacity, View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius, shadow } from '../styles/theme'
import { useTheme } from '../store/themeStore'

const PERMISSION_CONFIG = {
    admin:  { label: 'Admin',  bg: '#FEE2E2', text: '#B91C1C' },
    editor: { label: 'Editor', bg: '#FEF3C7', text: '#B45309' },
    reader: { label: 'Lector', bg: '#D1FAE5', text: '#065F46' },
}

export default function GroupCard({ group, onPress }) {
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const cfg = PERMISSION_CONFIG[group.permission] || { label: group.permission, bg: '#F3F4F6', text: '#374151' }

    return (
        <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
            <View style={styles.iconContainer}>
                <Ionicons name="people" size={20} color={colors.primary} />
            </View>
            <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>{group.name}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
                <Text style={[styles.badgeText, { color: cfg.text }]}>{cfg.label}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </TouchableOpacity>
    )
}

const createStyles = (colors) => StyleSheet.create({
    card: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.surface, borderRadius: radius.md,
        padding: spacing.md, ...shadow.sm,
    },
    iconContainer: {
        width: 42, height: 42, borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
    },
    info: { flex: 1 },
    name: { fontSize: 15, fontWeight: '600', color: colors.text },
    badge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3, marginRight: spacing.sm },
    badgeText: { fontSize: 12, fontWeight: '700' },
})
