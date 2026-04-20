import { useState } from 'react'
import {
    View, Text, TextInput, TouchableOpacity,
    Alert, KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native'
import { useRouter } from 'expo-router'
import { register, login } from '../../services/auth'
import { useAuth } from '../../store/authStore'

export default function Register() {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const { singIn } = useAuth()
    const router = useRouter()

    const handleRegister = async () => {
        if (!name || !email || !password) {
            Alert.alert('Error', 'Por favor completa todos los campos')
            return
        }
        if (password.length < 8) {
            Alert.alert('Error', 'La contraseña debe tener al menos 8 caracteres')
            return
        }
        setLoading(true)
        try {
            await register(name, email, password)
            const data = await login(email, password)
            singIn(data.user, data.token)
            router.replace('/(tabs)')
        } catch (error) {
            const errors = error.response?.data?.errors
            const message = errors
                ? Object.values(errors).flat().join('\n')
                : 'Error al registrarse'
            Alert.alert('Error', message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <KeyboardAvoidingView
            className="flex-1 bg-white"
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView className="flex-1" contentContainerStyle={{ padding: 24 }}>
                <TouchableOpacity className="mb-6 mt-10" onPress={() => router.back()}>
                    <Text className="text-primary text-sm">← Volver</Text>
                </TouchableOpacity>

                <Text className="text-2xl font-semibold text-gray-900 mb-1">Crear cuenta</Text>
                <Text className="text-sm text-gray-500 mb-8">Únete a la comunidad de músicos</Text>

                <View className="gap-4">
                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">Nombre</Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900"
                            placeholder="Tu nombre"
                            value={name}
                            onChangeText={setName}
                        />
                    </View>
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
                            placeholder="Mínimo 8 caracteres"
                            secureTextEntry
                            value={password}
                            onChangeText={setPassword}
                        />
                    </View>

                    <TouchableOpacity
                        className="bg-primary rounded-full py-3 items-center mt-2"
                        onPress={handleRegister}
                        disabled={loading}
                    >
                        {loading
                            ? <ActivityIndicator color="#fff" />
                            : <Text className="text-white font-medium text-sm">Crear cuenta</Text>
                        }
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    )
}
