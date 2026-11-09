import { useState, useEffect } from 'react'
import {
    View, Text, TextInput, TouchableOpacity,
    Alert, KeyboardAvoidingView, Platform,
    ActivityIndicator, StyleSheet, ScrollView,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { login, resendVerificationCode } from '../../services/auth'
import { useAuth } from '../../store/authStore'
import { spacing, radius, shadow } from '../../styles/theme'
import { useTheme } from '../../store/themeStore'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const { singIn, user, loading: authLoading } = useAuth()
    const navigation = useNavigation()
    const { colors } = useTheme()
    const styles = createStyles(colors)

    useEffect(() => {
        if (!authLoading && user) {
            navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] })
        }
    }, [authLoading, user, navigation])

    const handleLogin = async () => {
        if (!email || !password) {
            Alert.alert('Error', 'Por favor completa todos los campos')
            return
        }
        setLoading(true)
        try {
            const data = await login(email, password)
            singIn(data.user, data.token)
        } catch (error) {
            if (error.response?.data?.code === 'EMAIL_NOT_VERIFIED') {
                const verificationEmail = email.trim().toLowerCase()

                try{
                    await resendVerificationCode(verificationEmail)
                    navigation.navigate('VerifyEmail', {
                        email: verificationEmail,
                    })
                } catch (resendError) {
                    Alert.alert(
                        'Verifica tu correo',
                        resendError.response?.data?.message ||
                            'No se pudo enviar el código. Inténtalo de nuevo.'
                    )

                    navigation.navigate('VerifyEmail', {
                        email: verificationEmail,
                    })
                }

                return
            }

            Alert.alert(
                'Error',
                error.response?.data?.message || 'Credenciales incorrectas'
            )
        } finally {
            setLoading(false)
        }
    }

    if(authLoading || user){
        return(
            <View style={styles.container}>
                <ActivityIndicator size="large" color={colors.primary}/>
            </View>
        )
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            
        >
            <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
                <View style={styles.logoContainer}>
                    <View style={styles.logoCircle}>
                        <Ionicons name="musical-notes" size={36} color={colors.white} />
                    </View>
                    <Text style={styles.appName}>ChordLyrics</Text>
                    <Text style={styles.appTagline}>Crea. Comparte. Toca.</Text>
                </View>

                <View style={styles.form}>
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
                                placeholder="••••••••"
                                placeholderTextColor={colors.textMuted}
                                secureTextEntry={!showPassword}
                                value={password}
                                onChangeText={setPassword}
                            />
                            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.textMuted} />
                            </TouchableOpacity>
                        </View>
                        <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')} style={styles.forgotBtn}>
                            <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity style={styles.btnPrimary} onPress={handleLogin} disabled={loading} activeOpacity={0.85}>
                        {loading
                            ? <ActivityIndicator color={colors.white} />
                            : <Text style={styles.btnPrimaryText}>Iniciar sesión</Text>
                        }
                    </TouchableOpacity>

                    <View style={styles.divider}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.dividerText}>o</Text>
                        <View style={styles.dividerLine} />
                    </View>

                    <TouchableOpacity style={styles.btnOutline} onPress={() => navigation.navigate('Register')} activeOpacity={0.85}>
                        <Text style={styles.btnOutlineText}>Crear cuenta nueva</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.xxl },
    logoContainer: { alignItems: 'center', marginBottom: spacing.xl },
    logoCircle: {
        width: 80, height: 80, borderRadius: radius.full,
        backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
        marginBottom: spacing.md, ...shadow.primary,
    },
    appName: { fontSize: 28, fontWeight: '700', color: colors.text, letterSpacing: -0.5 },
    appTagline: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    form: { gap: spacing.md },
    field: { gap: spacing.xs },
    label: { fontSize: 13, fontWeight: '600', color: colors.text },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center',
        borderWidth: 1.5, borderColor: colors.border,
        borderRadius: radius.md, backgroundColor: colors.background,
        paddingHorizontal: spacing.md,
    },
    inputIcon: { marginRight: spacing.sm },
    input: { flex: 1, height: 50, fontSize: 15, color: colors.text },
    eyeBtn: { padding: spacing.xs },
    forgotBtn: { alignSelf: 'flex-end', marginTop: spacing.xs },
    forgotText: { fontSize: 13, color: colors.primary, fontWeight: '500' },
    btnPrimary: {
        height: 52, borderRadius: radius.full, backgroundColor: colors.primary,
        alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm, ...shadow.primary,
    },
    btnPrimaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
    divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
    dividerText: { fontSize: 13, color: colors.textMuted },
    btnOutline: {
        height: 52, borderRadius: radius.full, borderWidth: 1.5,
        borderColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    },
    btnOutlineText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
})
