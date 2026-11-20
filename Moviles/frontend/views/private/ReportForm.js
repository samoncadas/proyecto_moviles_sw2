import { useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFeedback } from '../../store/feedbackStore'
import { useTheme } from '../../store/themeStore'
import { submitReport } from '../../services/moderation'

export const reportTypes = { song: 'Canción', collection: 'Colección', group: 'Grupo', user: 'Usuario', invitation: 'Invitación' }
export const reportReasons = { copyright: 'Derechos de autor', harassment: 'Acoso o abuso', hate: 'Odio', personal_data: 'Datos personales', sexual_content: 'Contenido sexual', illegal: 'Contenido ilegal', spam: 'Spam', other: 'Otro motivo' }

export default function ReportForm({ route }) {
    const navigation = useNavigation()
    const { targetType, targetId, label, source, choices = [] } = route.params
    const { colors } = useTheme()
    const { top, bottom } = useSafeAreaInsets()
    const { showAlert, showToast } = useFeedback()
    const [reason, setReason] = useState(null)
    const [details, setDetails] = useState('')
    const [selected, setSelected] = useState(null)
    const [sending, setSending] = useState(false)
    const lock = useRef(false)
    const heading = { color: colors.text, fontFamily: 'SpaceGroteskBold', fontSize: 17 }
    function option(value, text, active, press) {
        return <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{ checked: active }}
            onPress={press} style={{ padding: 10, borderRadius: 10, borderWidth: 1, borderColor: active ? colors.primary : colors.border }}>
            <Text style={{ color: active ? colors.primary : colors.text }}>{text}</Text>
        </TouchableOpacity>
    }
    async function send() {
        if (!reason || lock.current) return
        lock.current = true
        setSending(true)
        try {
            await submitReport({ targetType, targetId, reason, details: details.trim(), source: source || selected })
        } catch (err) {
            showAlert('Denuncia', err.response?.data?.message || 'No se pudo enviar. Inténtalo de nuevo.')
            return
        } finally { lock.current = false; setSending(false) }
        if (navigation.isFocused()) navigation.goBack()
        showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
    }
    return <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.surface }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: top + 16, paddingBottom: bottom + 24, gap: 14 }}>
        <Text accessibilityRole="header" style={[heading, { fontSize: 23 }]}>Denunciar {reportTypes[targetType].toLowerCase()}</Text>
        <Text style={{ color: colors.textSecondary }}>{label}</Text>
        <Text style={heading}>Motivo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.entries(reportReasons).map(([key, text]) =>
            option(key, text, reason === key, () => setReason(key)))}</View>
        {choices.length > 0 && <>
            <Text style={heading}>{targetType === 'collection' ? 'Canción relacionada' : 'Colección relacionada'} (opcional)</Text>
            {choices.map(c => option(c.id, c.name, selected?.id === c.id, () => setSelected(selected?.id === c.id ? null : c)))}
        </>}
        <Text style={heading}>¿Qué parte deberíamos revisar? (opcional)</Text>
        <TextInput multiline maxLength={1000} value={details} onChangeText={setDetails} accessibilityLabel="Detalles de la denuncia"
            placeholder="Por ejemplo, una línea de la letra o lo que ocurrió." placeholderTextColor={colors.textSecondary}
            style={{ color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: 10, padding: 12, minHeight: 90, textAlignVertical: 'top' }} />
        <TouchableOpacity accessibilityRole="button" disabled={!reason || sending} onPress={send}
            style={{ backgroundColor: colors.primary, borderRadius: 12, padding: 14, opacity: !reason || sending ? 0.5 : 1 }}>
            <Text style={{ color: colors.primaryText, textAlign: 'center' }}>{sending ? 'Enviando…' : 'Enviar denuncia'}</Text>
        </TouchableOpacity>
        <TouchableOpacity disabled={sending} onPress={() => navigation.goBack()}><Text style={{ color: colors.text, textAlign: 'center', padding: 8 }}>Cancelar</Text></TouchableOpacity>
    </ScrollView>
}
