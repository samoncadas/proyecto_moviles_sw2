import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../store/themeStore'

export default function EncoreAlert({ title, message, buttons, onSelect, onCancel, severity }) {
    const { colors } = useTheme()
    const destructive = buttons.some(button => button.style === 'destructive')
    const warning = destructive || severity === 'error'

    return (
        <Modal
            visible
            transparent
            animationType="fade"
            onRequestClose={onCancel}
        >
            <View style={styles.backdrop}>
                <View
                    accessibilityViewIsModal
                    style={[styles.card, { backgroundColor: colors.surface }]}
                >
                    <ScrollView bounces={false} contentContainerStyle={styles.content}>
                        <Ionicons
                            accessible={false}
                            name={warning ? 'warning-outline' : 'information-circle-outline'}
                            size={30}
                            color={warning ? colors.error : colors.primary}
                        />

                        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
                            {title}
                        </Text>

                        {!!message && (
                            <Text style={[styles.message, { color: colors.textSecondary }]}>
                                {message}
                            </Text>
                        )}

                        <View style={styles.actions}>
                            {buttons.map((button, index) => {
                                const cancel = button.style === 'cancel'
                                const danger = button.style === 'destructive'
                                const backgroundColor = cancel
                                    ? colors.background
                                    : danger ? colors.error : colors.primaryFill
                                const color = cancel
                                    ? colors.text
                                    : danger ? colors.surface : colors.primaryText

                                return (
                                    <Pressable
                                        key={`${index}-${button.text}`}
                                        accessibilityRole="button"
                                        onPress={() => onSelect(index)}
                                        style={({ pressed }) => [
                                            styles.button,
                                            { backgroundColor, opacity: pressed ? 0.8 : 1 },
                                        ]}
                                    >
                                        <Text style={[styles.buttonText, { color }]}>
                                            {button.text}
                                        </Text>
                                    </Pressable>
                                )
                            })}
                        </View>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    )
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
        backgroundColor: 'rgba(12, 15, 17, 0.65)',
    },
    card: {
        width: '100%',
        maxWidth: 400,
        maxHeight: '85%',
        borderRadius: 24,
        overflow: 'hidden',
    },
    content: { padding: 24, gap: 12 },
    title: { fontFamily: 'Righteous', fontSize: 23 },
    message: { fontFamily: 'SpaceGrotesk', fontSize: 16, lineHeight: 24 },
    actions: { marginTop: 8, gap: 8 },
    button: {
        minHeight: 48,
        paddingHorizontal: 16,
        paddingVertical: 12,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 12,
    },
    buttonText: { fontFamily: 'SpaceGroteskBold', fontSize: 16, textAlign: 'center' },
})
