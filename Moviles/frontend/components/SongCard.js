import {
    TouchableOpacity,
    View,
    Text,
    StyleSheet,
    ActivityIndicator,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius, shadow } from '../styles/theme'
import { useTheme } from '../store/themeStore'

export default function SongCard({
    song,
    onPress,
    onSaveOffline,
    onRemoveOffline,
    isSavedOffline = false,
    isSavingOffline = false,
    canSaveOffline = true,
}) {
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const authors = song.authors?.map((author) => author.name).join(', ') || 'Sin autor'
    const downloadDisabled =
        isSavingOffline || (!isSavedOffline && !canSaveOffline)

    return (
        <View style={styles.row}>
            <TouchableOpacity
                style={styles.card}
                onPress={onPress}
                activeOpacity={0.75}
            >
                <View style={styles.iconContainer}>
                    <Ionicons
                        name="musical-note"
                        size={20}
                        color={colors.primary}
                    />
                </View>

                <View style={styles.info}>
                    <Text style={styles.name} numberOfLines={1}>
                        {song.name}
                    </Text>
                    <Text style={styles.authors} numberOfLines={1}>
                        {authors}
                    </Text>
                </View>

                {song.tone && (
                    <View style={styles.toneBadge}>
                        <Text style={styles.toneText}>{song.tone}</Text>
                    </View>
                )}

                <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.textMuted}
                />
            </TouchableOpacity>

            {onSaveOffline && (
                <TouchableOpacity
                    style={[
                        styles.downloadButton,
                        downloadDisabled && styles.downloadDisabled,
                    ]}
                    onPress={isSavedOffline ? onRemoveOffline : onSaveOffline}
                    disabled={downloadDisabled}
                    accessibilityRole="button"
                    accessibilityLabel={
                        isSavedOffline
                            ? 'Quitar canción guardada de este dispositivo'
                            : 'Guardar canción para usar offline'
                    }
                >
                    {isSavingOffline ? (
                        <ActivityIndicator
                            size="small"
                            color={colors.primary}
                        />
                    ) : (
                        <Ionicons
                            name={
                                isSavedOffline
                                    ? 'trash-outline'
                                    : 'download-outline'
                            }
                            size={22}
                            color={colors.primary}
                        />
                    )}
                </TouchableOpacity>
            )}
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
        gap: spacing.xs,
    },
    card: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        padding: spacing.md,
        borderWidth: 1,
        borderColor: colors.border,
        ...shadow.sm,
    },
    iconContainer: {
        width: 42,
        height: 42,
        borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.md,
    },
    info: { flex: 1 },
    name: { fontSize: 15, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    authors: {
        fontFamily: 'SpaceGrotesk', fontSize: 13,
        color: colors.textSecondary,
        marginTop: 2,
    },
    toneBadge: {
        backgroundColor: colors.primaryLight,
        borderRadius: radius.sm,
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
        marginRight: spacing.sm,
    },
    toneText: { fontSize: 12, fontFamily: 'SpaceGroteskBold', color: colors.primary },
    downloadButton: {
        width: 42,
        height: 42,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surface,
        ...shadow.sm,
    },
    downloadDisabled: {
        opacity: 0.55,
    },
})
