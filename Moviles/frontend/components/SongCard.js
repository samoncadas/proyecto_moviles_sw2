import SongMenu from './SongMenu'
import {
    TouchableOpacity,
    View,
    Text,
    StyleSheet,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius, shadow } from '../styles/theme'
import { useTheme } from '../store/themeStore'

export default function SongCard({
    song,
    onPress,
    onSelect, onAdd, selecting, selected,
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
                style={[styles.card, selected && { borderColor: colors.primary }]}
                accessibilityRole={selecting ? 'checkbox' : 'button'}
                accessibilityState={selecting ? { checked: selected } : undefined}
                onPress={onPress}
                activeOpacity={0.75}
            >
                <View style={styles.iconContainer}>
                    <Ionicons
                        name={selecting ? (selected ? 'checkbox' : 'square-outline') : 'musical-note'}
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

            </TouchableOpacity>
            {onSaveOffline && !selecting && <SongMenu label={'Opciones de ' + song.name} actions={[
                { title: isSavedOffline ? 'Quitar descarga' : 'Descargar canción', icon: isSavedOffline ? 'cloud-offline-outline' : 'download-outline',
                    disabled: downloadDisabled || Boolean(song.pendingSync), run: isSavedOffline ? onRemoveOffline : onSaveOffline },
                { title: 'Agregar a una colección', icon: 'albums-outline', run: onAdd },
                { title: 'Seleccionar', icon: 'checkbox-outline', run: onSelect },
            ]} />}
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
