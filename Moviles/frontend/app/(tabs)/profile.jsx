import { View, Text, TouchableOpacity, Alert } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useAuth } from '../../store/authStore'
import { logout } from '../../services/auth'

export default function Profile() {
    const { user, singOut } = useAuth()
    const router = useRouter()

    const handleLogout = () => {
        Alert.alert('Cerrar sesión', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Salir',
                style: 'destructive',
                onPress: async () => {
                    try { await logout() } catch {}
                    singOut()
                    router.replace('/(auth)/login')
                },
            },
        ])
    }

    const initial = user?.name?.charAt(0)?.toUpperCase() || '?'

    return (
        <View className="flex-1 bg-white">
            <View className="px-4 pt-14 pb-4">
                <Text className="text-2xl font-semibold text-gray-900">Perfil</Text>
            </View>

            <View className="items-center py-8">
                <View className="w-20 h-20 rounded-full bg-primary items-center justify-center mb-4">
                    <Text className="text-3xl font-bold text-white">{initial}</Text>
                </View>
                <Text className="text-xl font-semibold text-gray-900">{user?.name}</Text>
                <Text className="text-sm text-gray-500 mt-1">{user?.email}</Text>
                {user?.role && (
                    <View className="mt-2 bg-primary-light rounded-full px-3 py-1">
                        <Text className="text-xs font-medium text-primary">{user.role}</Text>
                    </View>
                )}
            </View>

            <View className="px-4 border-t border-gray-100">
                <TouchableOpacity
                    className="flex-row items-center py-4 border-b border-gray-100"
                    onPress={handleLogout}
                >
                    <Ionicons name="log-out-outline" size={22} color="#EF4444" />
                    <Text className="ml-3 text-red-500 font-medium">Cerrar sesión</Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}
