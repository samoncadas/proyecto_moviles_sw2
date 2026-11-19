import { useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../store/themeStore'

export default function SongMenu({ label, actions }) {
    const trigger = useRef(null)
    const [anchor, setAnchor] = useState(null)
    const { width, height } = useWindowDimensions()
    const { colors } = useTheme()
    const menuWidth = Math.min(264, width - 24)
    const menuHeight = Math.min(actions.length * 52, height - 48)
    return <>
        <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={label}
            style={{ padding: 12 }} onPress={() => trigger.current?.measureInWindow((x, y, w, h) => setAnchor({ x: x + w, y, bottom: y + h }))}>
            <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
        </Pressable>
        {anchor && <Modal transparent visible onRequestClose={() => setAnchor(null)}>
            <Pressable accessibilityLabel="Cerrar menú" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.18)' }} onPress={() => setAnchor(null)} />
            <View style={{ position: 'absolute', left: Math.max(12, Math.min(width - menuWidth - 12, anchor.x - menuWidth)),
                top: anchor.bottom + menuHeight < height - 12 ? anchor.bottom : Math.max(12, anchor.y - menuHeight),
                width: menuWidth, maxHeight: menuHeight, backgroundColor: colors.surface, borderRadius: 14, elevation: 6 }}>
                <ScrollView>{actions.map(({ title, icon, run, danger, disabled }) =>
                    <Pressable key={title} accessibilityRole="button" disabled={disabled} onPress={() => { setAnchor(null); run() }}
                        style={{ minHeight: 52, paddingHorizontal: 16, alignItems: 'center', flexDirection: 'row', gap: 12, opacity: disabled ? 0.45 : 1 }}>
                        <Ionicons name={icon} size={20} color={danger ? colors.error : colors.primary} />
                        <Text style={{ flex: 1, color: danger ? colors.error : colors.text, fontFamily: 'SpaceGroteskMedium' }}>{title}</Text>
                    </Pressable>)}</ScrollView>
            </View>
        </Modal>}
    </>
}
