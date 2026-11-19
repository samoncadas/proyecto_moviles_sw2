import { useFeedback } from '../../store/feedbackStore'
import { useState } from 'react'
import {
    View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator,
    StyleSheet, ScrollView, Linking,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'
import { register } from '../../services/auth'

export default function Register() {
    const { showAlert } = useFeedback()
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const navigation = useNavigation()
    const [acceptedTerms, setAcceptedTerms] = useState(false)
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const handleRegister = async () => {
        if (!name || !email || !password) {
            showAlert('Error', 'Por favor completa todos los campos')
            return
        }
        if (password.length < 8) {
            showAlert('Error', 'La contraseña debe tener al menos 8 caracteres')
            return
        }

        if(!acceptedTerms){
            showAlert('Error', 'Debes aceptar los términos de uso para crear una cuenta')
            return
        }
        setLoading(true)
        try {
            await register(
                name.trim(),
                email.trim().toLowerCase(),
                password,
                acceptedTerms
            )

            navigation.reset({
                index: 0,
                routes: [{
                    name: 'VerifyEmail',
                    params: { email: email.trim().toLowerCase() },
                }],
            })

        } catch (error) {
            const errors = error.response?.data?.errors
            const message = errors 
                ? Object.values(errors).flat().join('\n') 
                : error.response?.data?.message || error.message || 'Error al registrarse'
            showAlert('Error', message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                    <Ionicons name="arrow-back" size={20} color={colors.primary} />
                    <Text style={styles.backText}>Volver</Text>
                </TouchableOpacity>

                <View style={styles.header}>
                    <Text style={styles.title}>Crear cuenta</Text>
                    <Text style={styles.subtitle}>Únete a la comunidad de músicos</Text>
                </View>

                <View style={styles.form}>
                    <View style={styles.field}>
                        <Text style={styles.label}>Nombre</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="person-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Tu nombre"
                                placeholderTextColor={colors.textMuted}
                                value={name}
                                onChangeText={setName}
                            />
                        </View>
                    </View>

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

                    <View style={styles.field}>
                        <Text style={styles.label}>Contraseña</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="lock-closed-outline" size={18} color={colors.textMuted} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Mínimo 8 caracteres"
                                placeholderTextColor={colors.textMuted}
                                secureTextEntry={!showPassword}
                                value={password}
                                onChangeText={setPassword}
                            />
                            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    <TouchableOpacity
                        style={styles.termsRow}
                        onPress={() => setAcceptedTerms((current) => !current)}
                        accessibilityRole="checkbox"
                        accessibilityState={{checked:acceptedTerms}}
                        accessibilityLabel="Aceptar los términos de uso"
                    >
                        <Ionicons
                            name={acceptedTerms ? 'checkmark-circle' : 'ellipse-outline'}
                            size={22}
                            color={acceptedTerms ? colors.primary : colors.textMuted}
                        />
                        <Text style={styles.termsText}>
                            Acepto los{' '}
                            <Text
                                style={styles.termsLink}
                                onPress={() => Linking.openURL('https://api.chikirock.baby/terms')}
                            >
                                términos de uso
                            </Text>

                            {' y la '}
                            <Text
                                style={styles.termsLink}
                                onPress={() => Linking.openURL('https://api.chikirock.baby/privacy')}
                            >
                                política de privacidad
                            </Text>
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.btnPrimary} onPress={handleRegister} disabled={loading} activeOpacity={0.85}>
                        {loading
                            ? <ActivityIndicator color={colors.primaryText} />
                            : <Text style={styles.btnPrimaryText}>Crear cuenta</Text>
                        }
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    scroll: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.xl },
    backBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xl },
    backText: { color: colors.primary, fontSize: 15, fontFamily: 'SpaceGroteskMedium' },
    header: { marginBottom: spacing.xl },
    title: { fontSize: 28, fontFamily: 'Righteous', color: colors.text, letterSpacing: -0.5 },
    subtitle: { fontFamily: 'SpaceGrotesk', fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    form: { gap: spacing.md },
    field: { gap: spacing.xs },
    label: { fontSize: 13, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center',
        borderWidth: 1.5, borderColor: colors.border,
        borderRadius: radius.md, backgroundColor: colors.background,
        paddingHorizontal: spacing.md,
    },
    inputIcon: { marginRight: spacing.sm },
    input: { flex: 1, height: 50, fontFamily: 'SpaceGrotesk', fontSize: 15, color: colors.text },
    eyeBtn: { padding: spacing.xs },
    btnPrimary: {
        height: 52, borderRadius: radius.full, backgroundColor: colors.primaryFill,
        alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm, ...shadow.primary,
    },
    btnPrimaryText: { color: colors.primaryText, fontSize: 16, fontFamily: 'SpaceGroteskBold' },
    termsRow:{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginTop: spacing.xs,
    },
    termsText: {
        flex: 1,
        color: colors.textSecondary,
        fontFamily: 'SpaceGrotesk', fontSize: 13,
    },
    termsLink: {
        color: colors.primary,
        fontFamily: 'SpaceGroteskMedium',
        textDecorationLine: 'underline',
    }
})
