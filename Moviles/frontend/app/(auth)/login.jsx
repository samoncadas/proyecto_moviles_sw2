import { useState } from 'react'
import {
    View, Text, TextInput, TouchableOpacity,
    Alert, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native'
import { useRouter } from 'expo-router'
import { login } from '../../services/auth'
import { useAuth } from '../../store/authStore'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const { singIn } = useAuth()
    const router = useRouter()

    const handleLogin = async () => {
        if (!email || !password) {
            Alert.alert('Error', 'Por favor completa todos los campos')
            return
        }
        setLoading(true)
        try {
            const data = await login(email, password)
            singIn(data.user, data.token)
            router.replace('/(tabs)')
        } catch (error) {
            Alert.alert('Error', error.response?.data?.message || 'Credenciales incorrectas')
        } finally {
            setLoading(false)
        }
    }

    return (
        <KeyboardAvoidingView
            className="flex-1 bg-white"
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <View className="flex-1 justify-center px-6">
                <View className="items-center mb-10">
                    <View className="w-16 h-16 rounded-full bg-primary items-center justify-center mb-4">
                        <View className="w-8 h-8 rounded-full border-4 border-white" />
                    </View>
                    <Text className="text-2xl font-semibold text-gray-900">ChordLyrics</Text>
                    <Text className="text-sm text-gray-500 mt-1">Toca. Canta. Compone</Text>
                </View>

                <View className="gap-4">
                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">
                            Correo electrónico
                        </Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900"
                            placeholder="correo@ejemplo.com"
                            keyboardType="email-address"
                            autoCapitalize="none"
                            value={email}
                            onChangeText={setEmail}
                        />
                    </View>

                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">Contraseña</Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900"
                            placeholder="*******"
                            secureTextEntry
                            value={password}
                            onChangeText={setPassword}
                        />
                        <TouchableOpacity
                            className="self-end mt-1"
                            onPress={() => router.push('/(auth)/forgot-password')}
                        >
                            <Text className="text-xs text-primary">¿Olvidaste tu contraseña?</Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        className="bg-primary rounded-full py-3 items-center mt-2"
                        onPress={handleLogin}
                        disabled={loading}
                    >
                        {loading
                            ? <ActivityIndicator color="#fff" />
                            : <Text className="text-white font-medium text-sm">Iniciar sesión</Text>
                        }
                    </TouchableOpacity>

                    <TouchableOpacity
                        className="border border-primary rounded-full py-3 items-center"
                        onPress={() => router.push('/(auth)/register')}
                    >
                        <Text className="text-primary text-sm">Crear cuenta</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </KeyboardAvoidingView>
    )
}
