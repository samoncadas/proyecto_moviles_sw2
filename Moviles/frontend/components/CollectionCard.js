import { TouchableOpacity, View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius, shadow } from '../styles/theme'
import { useTheme } from '../store/themeStore'

export default function CollectionCard({ collection, onPress }) {
    const { colors } = useTheme()
    const styles = createStyles(colors)

    return (
        <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
            <View style={styles.iconContainer}>
                <Ionicons name="albums" size={20} color={colors.primary} />
            </View>
            <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>{collection.name}</Text>
                {collection.id_group
                    ? <Text style={styles.sub}>Colección de grupo</Text>
                    : <Text style={styles.sub}>Colección personal</Text>
                }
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
    sub: { fontFamily: 'SpaceGrotesk', fontSize: 13, color: colors.textSecondary, marginTop: 2 },
})
