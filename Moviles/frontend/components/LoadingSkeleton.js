import { Animated, StyleSheet, View } from 'react-native'
import { useEffect, useRef } from 'react'
import { spacing, radius } from '../styles/theme'
import { useTheme } from '../store/themeStore'

export default function LoadingSkeleton({ variant = 'song', count = 4 }) {
    const { colors } = useTheme()
    const styles = createStyles(colors)
    const opacity = useRef(new Animated.Value(0.45)).current
    const hasSubtitle = variant !== 'group'
    const hasBadge = variant === 'group'
    const hasTone = variant === 'song'

    useEffect(() => {
        const pulse = Animated.loop(Animated.sequence([
            Animated.timing(opacity, {
                toValue: 0.9,
                duration: 700,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: 0.45,
                duration: 700,
                useNativeDriver: true,
            }),
        ]))

        pulse.start()
        return () => pulse.stop()
    }, [opacity])

    return (
        <View style={styles.list}>
            {Array.from({ length: count }, (_, index) => (
                <View key={index} style={styles.card}>
                    <Animated.View style={[styles.block, styles.icon, { opacity }]} />

                    <View style={styles.info}>
                        <Animated.View style={[styles.block, styles.titleLine, { opacity }]} />
                        {hasSubtitle && (
                            <Animated.View style={[styles.block, styles.subtitleLine, { opacity }]} />
                        )}
                    </View>

                    {hasBadge && (
                        <Animated.View style={[styles.block, styles.badge, { opacity }]} />
                    )}

                    {hasTone && (
                        <Animated.View style={[styles.block, styles.tone, { opacity }]} />
                    )}
                </View>
            ))}
        </View>
    )
}

const createStyles = (colors) => StyleSheet.create({
    list: {
        flex: 1,
        padding: spacing.md,
        gap: spacing.sm,
        backgroundColor: colors.background,
    },
    card: {
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
        gap: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.surface,
    },
    block: {
        backgroundColor: colors.border,
        borderRadius: radius.sm,
    },
    icon: {
        width: 42,
        height: 42,
        borderRadius: radius.full,
    },
    info: {
        flex: 1,
        gap: spacing.sm,
    },
    titleLine: {
        width: '68%',
        height: 14,
    },
    subtitleLine: {
        width: '46%',
        height: 10,
    },
    badge: {
        width: 52,
        height: 22,
        borderRadius: radius.sm,
    },
    tone: {
        width: 34,
        height: 22,
        borderRadius: radius.full,
    },
})
