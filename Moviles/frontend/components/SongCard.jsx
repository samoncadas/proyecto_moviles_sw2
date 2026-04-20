import { TouchableOpacity, View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors, spacing, radius, shadow } from '../styles/theme'

export default function SongCard({ song, onPress }) {
    const authors = song.authors?.map((a) => a.name).join(', ') || 'Sin autor'

    return (
        <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>
            <View style={styles.iconContainer}>
                <Ionicons name="musical-note" size={20} color={colors.primary} />
            </View>
            <View style={styles.info}>
                <Text style={styles.name} numberOfLines={1}>{song.name}</Text>
                <Text style={styles.authors} numberOfLines={1}>{authors}</Text>
            </View>
            {song.tone && (
                <View style={styles.toneBadge}>
                    <Text style={styles.toneText}>{song.tone}</Text>
                </View>
            )}
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </TouchableOpacity>
    )
}

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: colors.white, borderRadius: radius.md,
        padding: spacing.md, ...shadow.sm,
    },
    iconContainer: {
        width: 42, height: 42, borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center', justifyContent: 'center', marginRight: spacing.md,
    },
    info: { flex: 1 },
    name: { fontSize: 15, fontWeight: '600', color: colors.text },
    authors: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    toneBadge: {
        backgroundColor: colors.primaryLight, borderRadius: radius.sm,
        paddingHorizontal: spacing.sm, paddingVertical: 3, marginRight: spacing.sm,
    },
    toneText: { fontSize: 12, fontWeight: '700', color: colors.primary },
})
