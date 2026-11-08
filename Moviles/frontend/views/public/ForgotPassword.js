import { useState } from 'react'
import {
    View, Text, TextInput, TouchableOpacity,
    Alert, KeyboardAvoidingView, Platform,
    ActivityIndicator, StyleSheet,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { forgotPassword } from '../../services/auth'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'

export default function ForgotPassword() {
    const [email, setEmail] = useState('')
    const [loading, setLoading] = useState(false)
    const [sent, setSent] = useState(false)
    const navigation = useNavigation()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const handleSend = async () => {
        if (!email) { Alert.alert('Error', 'Por favor ingresa tu correo'); return }
        setLoading(true)
        try {
            await forgotPassword(email)
            setSent(true)
        } catch (error) {
            Alert.alert('Error', error.response?.data?.message || 'Error al enviar el correo')
        } finally {
            setLoading(false)
        }
    }

    if (sent) {
        return (
            <View style={styles.successContainer}>
                <View style={styles.successIcon}>
                    <Ionicons name="checkmark" size={36} color={colors.primary} />
                </View>
                <Text style={styles.successTitle}>Correo enviado</Text>
                <Text style={styles.successText}>
                    Revisa tu bandeja de entrada y sigue las instrucciones para restablecer tu contraseña.
                </Text>
                <TouchableOpacity style={styles.btnPrimary} onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })}>
                    <Text style={styles.btnPrimaryText}>Volver al inicio de sesión</Text>
                </TouchableOpacity>
            </View>
        )
    }

    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={styles.inner}>
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={20} color={colors.primary} />
                    <Text style={styles.backText}>Volver</Text>
                </TouchableOpacity>

                <Text style={styles.title}>Recuperar contraseña</Text>
                <Text style={styles.subtitle}>Ingresa tu correo y te enviaremos las instrucciones.</Text>

                <View style={styles.field}>
                    <Text style={styles.label}>Correo electrónico</Text>
                    <View style={styles.inputWrapper}>
                        <Ionicons name="mail-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                        <TextInput
                            style={styles.input}
                            placeholder="correo@ejemplo.com"
                            placeholderTextColor={colors.textMuted}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={setEmail}
                        />
                    </View>
                </View>

                <TouchableOpacity style={styles.btnPrimary} onPress={handleSend} disabled={loading} activeOpacity={0.85}>
                    {loading
                        ? <ActivityIndicator color={colors.white} />
                        : <Text style={styles.btnPrimaryText}>Enviar instrucciones</Text>
                    }
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    inner: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xl },
    backText: { color: colors.primary, fontSize: 15, fontWeight: '500' },
    title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
    subtitle: { fontSize: 14, color: colors.textSecondary, marginBottom: spacing.xl },
    field: { gap: spacing.xs, marginBottom: spacing.md },
    label: { fontSize: 13, fontWeight: '600', color: colors.text },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center',
        borderWidth: 1.5, borderColor: colors.border,
        borderRadius: radius.md, backgroundColor: colors.background,
        paddingHorizontal: spacing.md,
    },
    inputIcon: { marginRight: spacing.sm },
    input: { flex: 1, height: 50, fontSize: 15, color: colors.text },
    btnPrimary: {
        height: 52, borderRadius: radius.full, backgroundColor: colors.primary,
        alignItems: 'center', justifyContent: 'center', ...shadow.primary,
    },
    btnPrimaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    successContainer: { flex: 1, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
    successIcon: {
        width: 80, height: 80, borderRadius: radius.full,
        backgroundColor: colors.primaryLight, alignItems: 'center',
        justifyContent: 'center', marginBottom: spacing.lg,
    },
    successTitle: { fontSize: 24, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
    successText: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl, lineHeight: 22 },
})
