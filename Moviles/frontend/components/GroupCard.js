import { TouchableOpacity, View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius, shadow } from '../styles/theme'
import { useTheme } from '../store/themeStore'

const PERMISSION_CONFIG = {
    admin:  { label: 'Admin', background: 'roleAdminBg', foreground: 'roleAdminText' },
    editor: { label: 'Editor', background: 'roleEditorBg', foreground: 'roleEditorText' },
    reader: { label: 'Lector', background: 'roleReaderBg', foreground: 'roleReaderText' },
}

export default function GroupCard({ group, onPress }) {
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const cfg = PERMISSION_CONFIG[group.permission] || {
        label: group.permission,
        background: 'border',
        foreground: 'textSecondary',
    }

    return (
        <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
            <View style={styles.iconContainer}>
                <Ionicons name="people" size={20} color={colors.primary} />
            </View>
            <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>{group.name}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: colors[cfg.background] }]}>
                <Text style={[styles.badgeText, { color: colors[cfg.foreground] }]}>{cfg.label}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </TouchableOpacity>
    )
}

const createStyles = (colors) => StyleSheet.create({
    card: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.surface, borderRadius: radius.md,
        padding: spacing.md, borderWidth: 1, borderColor: colors.border, ...shadow.sm,
    },
    iconContainer: {
        width: 42, height: 42, borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
    },
    info: { flex: 1 },
    name: { fontSize: 15, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    badge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3, marginRight: spacing.sm },
    badgeText: { fontSize: 12, fontFamily: 'SpaceGroteskBold' },
})
