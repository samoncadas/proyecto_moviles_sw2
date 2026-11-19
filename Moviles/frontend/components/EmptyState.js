import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius } from '../styles/theme'
import { useTheme } from '../store/themeStore'

export default function EmptyState({
    icon,
    title,
    message,
    actionLabel,
    onAction,
}) {
    const { colors } = useTheme()
    const styles = createStyles(colors)

    return (
        <View style={styles.container}>
            <View style={styles.iconCircle}>
                <Ionicons name={icon} size={32} color={colors.primary} />
            </View>

            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>

            {actionLabel && onAction && (
                <TouchableOpacity
                    style={styles.button}
                    onPress={onAction}
                    accessibilityRole="button"
                >
                    <Text style={styles.buttonText}>{actionLabel}</Text>
                </TouchableOpacity>
            )}
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.xxl,
    },
    iconCircle: {
        width: 72,
        height: 72,
        borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.sm,
    },
    title: {
        color: colors.text,
        fontSize: 18,
        fontFamily: 'Righteous',
        textAlign: 'center',
    },
    message: {
        color: colors.textSecondary,
        fontFamily: 'SpaceGrotesk', fontSize: 14,
        lineHeight: 20,
        textAlign: 'center',
        marginTop: spacing.xs,
    },
    button: {
        marginTop: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: radius.full,
        backgroundColor: colors.primaryLight,
    },
    buttonText: {
        color: colors.primary,
        fontSize: 14,
        fontFamily: 'SpaceGroteskBold',
    },
})