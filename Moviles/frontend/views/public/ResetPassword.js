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
import { resetPasswordWithCode } from '../../services/auth'
import { useTheme } from '../../store/themeStore'
import { spacing, radius } from '../../styles/theme'

export default function ResetPassword() {
    const { showAlert } = useFeedback()
    const navigation = useNavigation()
    const route = useRoute()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const email = route.params?.email || ''
    const [code, setCode] = useState('')
    const [password, setPassword] = useState('')
    const [passwordConfirmation, setPasswordConfirmation] = useState('')
    const [loading, setLoading] = useState(false)

    const handleReset = async () => {
        if (!/^\d{6}$/.test(code)) {
            showAlert('Código inválido', 'Escribe los 6 dígitos recibidos.')
            return
        }

        if (password.length < 8) {
            showAlert('Contraseña inválida', 'Debe tener al menos 8 caracteres.')
            return
        }

        if (password !== passwordConfirmation) {
            showAlert('Error', 'Las contraseñas no coinciden.')
            return
        }

        setLoading(true)

        try {
            const result = await resetPasswordWithCode(
                email,
                code,
                password,
                passwordConfirmation
            )

            showAlert(
                'Contraseña actualizada',
                result.message,
                [{
                    text: 'Ir al inicio de sesión',
                    onPress: () => navigation.reset({
                        index: 0,
                        routes: [{ name: 'Login' }],
                    }),
                }]
            )
        } catch (error) {
            const validationErrors = error.response?.data?.errors
            const message = validationErrors
                ? Object.values(validationErrors).flat().join('\n')
                : error.response?.data?.message ||
                    'No se pudo cambiar la contraseña.'

            showAlert('Error', message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <View style={styles.content}>
                <Text style={styles.title}>Nueva contraseña</Text>
                <Text style={styles.message}>
                    Escribe el código enviado a {email} y tu nueva contraseña.
                </Text>

                <TextInput
                    style={styles.input}
                    value={code}
                    onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="Código de 6 dígitos"
                    placeholderTextColor={colors.textMuted}
                />

                <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    placeholder="Nueva contraseña"
                    placeholderTextColor={colors.textMuted}
                />

                <TextInput
                    style={styles.input}
                    value={passwordConfirmation}
                    onChangeText={setPasswordConfirmation}
                    secureTextEntry
                    placeholder="Repite la nueva contraseña"
                    placeholderTextColor={colors.textMuted}
                />

                <TouchableOpacity
                    style={styles.button}
                    onPress={handleReset}
                    disabled={loading}
                >
                    {loading
                        ? <ActivityIndicator color={colors.primaryText} />
                        : <Text style={styles.buttonText}>Cambiar contraseña</Text>}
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
        height: 52,
        paddingHorizontal: spacing.md,
        fontFamily: 'SpaceGrotesk', fontSize: 16,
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
})