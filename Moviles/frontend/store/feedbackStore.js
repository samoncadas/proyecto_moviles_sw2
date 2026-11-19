import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import EncoreAlert from '../components/EncoreAlert'
import { useTheme } from './themeStore'

const FeedbackContext = createContext(null)
export const useFeedback = () => useContext(FeedbackContext)

export function FeedbackProvider({ children }) {
    const { colors } = useTheme()
    const [queue, setQueue] = useState([])
    const [toast, setToast] = useState(null)
    const current = queue[0]
    const handled = useRef(null)
    const showAlert = useCallback((title, message, buttons = [{ text: 'Entendido' }]) => {
        setQueue(items => [...items, { title, message, buttons }])
    }, [])
    const showToast = useCallback((title, message) => setToast({ title, message }), [])

    useEffect(() => {
        if (!toast || current) return
        AccessibilityInfo.announceForAccessibility([toast.title, toast.message].filter(Boolean).join('. '))
        const timer = setTimeout(() => setToast(null), 5500)
        return () => clearTimeout(timer)
    }, [toast, current])

    const select = index => {
        if (handled.current === current) return
        handled.current = current
        setQueue(items => items.filter(item => item !== current))
        current.buttons[index]?.onPress?.()
    }

    return (
        <FeedbackContext.Provider value={{ showAlert, showToast }}>
            {children}
            {current && <EncoreAlert {...current} severity={current.title === 'Error' ? 'error' : 'info'} onSelect={select} onCancel={() => {
                const cancel = current.buttons.findIndex(button => button.style === 'cancel')
                if (cancel >= 0) select(cancel)
                else if (current.buttons.length === 1 && !current.buttons[0].onPress) select(0)
            }} />}
            {toast && !current && (
                <View pointerEvents="box-none" style={styles.overlay}>
                    <Pressable accessibilityRole="button" accessibilityHint="Toca para cerrar"
                        onPress={() => setToast(null)} style={[styles.toast, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Ionicons name="checkmark-circle" size={24} color={colors.success} />
                        <View style={styles.copy}>
                            <Text style={{ fontFamily: 'SpaceGroteskBold', color: colors.text }}>{toast.title}</Text>
                            {!!toast.message && <Text style={{ fontFamily: 'SpaceGrotesk', color: colors.textSecondary }}>{toast.message}</Text>}
                        </View>
                    </Pressable>
                </View>
            )}
        </FeedbackContext.Provider>
    )
}

const styles = StyleSheet.create({
    overlay: { position: 'absolute', bottom: 84, left: 16, right: 16, alignItems: 'center' },
    toast: { width: '100%', maxWidth: 420, padding: 16, borderWidth: 1, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 12, elevation: 5 },
    copy: { flex: 1, gap: 3 },
})
