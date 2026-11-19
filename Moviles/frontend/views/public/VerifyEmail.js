import { useFeedback } from '../../store/feedbackStore'
import { useState } from 'react'
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ActivityIndicator,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
} from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { useAuth } from '../../store/authStore'
import { verifyEmail, resendVerificationCode } from '../../services/auth'
import { useTheme } from '../../store/themeStore'
import { spacing, radius } from '../../styles/theme'

export default function VerifyEmail() {
    const { showAlert, showToast } = useFeedback()
    const navigation = useNavigation()
    const route = useRoute()
    const { singIn } = useAuth()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const email = route.params?.email || ''
    const [code, setCode] = useState('')
    const [loading, setLoading] = useState(false)
    const [resending, setResending] = useState(false)

    const handleVerify = async () => {
        if (!/^\d{6}$/.test(code)) {
            showAlert('Código inválido', 'Escribe los 6 dígitos que recibiste.')
            return
        }

        setLoading(true)

        try {
            const result = await verifyEmail(email, code)
            singIn(result.user, result.token)
            navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] })
        } catch (error) {
            showAlert(
                'No se pudo verificar',
                error.response?.data?.message || 'Revisa el código e inténtalo de nuevo.'
            )
        } finally {
            setLoading(false)
        }
    }

    const handleResend = async () => {
        setResending(true)

        try {
            const result = await resendVerificationCode(email)
            showToast('Solicitud enviada', result.message)
        } catch (error) {
            showAlert(
                'No se pudo enviar',
                error.response?.data?.message || 'Inténtalo de nuevo más tarde.'
            )
        } finally {
            setResending(false)
        }
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <View style={styles.content}>
                <Text style={styles.title}>Verifica tu correo</Text>
                <Text style={styles.message}>
                    Enviamos un código de 6 dígitos a {email}
                </Text>

                <TextInput
                    style={styles.input}
                    value={code}
                    onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="000000"
                    placeholderTextColor={colors.textMuted}
                    textAlign="center"
                />

                <TouchableOpacity
                    style={styles.button}
                    onPress={handleVerify}
                    disabled={loading}
                >
                    {loading
                        ? <ActivityIndicator color={colors.primaryText} />
                        : <Text style={styles.buttonText}>Verificar correo</Text>}
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.resend}
                    onPress={handleResend}
                    disabled={resending}
                >
                    <Text style={styles.resendText}>
                        {resending ? 'Enviando…' : 'Reenviar código'}
                    </Text>
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
        justifyContent: 'center',
        padding: spacing.lg,
    },
    content: {
        backgroundColor: colors.surface,
        padding: spacing.lg,
        borderRadius: radius.lg,
        gap: spacing.md,
    },
    title: {
        color: colors.text,
        fontSize: 24,
        fontFamily: 'Righteous',
        textAlign: 'center',
    },
    message: {
        color: colors.textSecondary,
        fontFamily: 'SpaceGrotesk', fontSize: 15,
        textAlign: 'center',
    },
    input: {
        color: colors.text,
        backgroundColor: colors.background,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.md,
        height: 56,
        fontFamily: 'SpaceGrotesk', fontSize: 24,
        letterSpacing: 8,
    },
    button: {
        height: 52,
        borderRadius: radius.full,
        backgroundColor: colors.primaryFill,
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonText: {
        color: colors.primaryText,
        fontSize: 16,
        fontFamily: 'SpaceGroteskBold',
    },
    resend: {
        alignItems: 'center',
        padding: spacing.sm,
    },
    resendText: {
        color: colors.primary,
        fontSize: 15,
        fontFamily: 'SpaceGroteskMedium',
    },
})