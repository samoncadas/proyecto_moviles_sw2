import { useState, useEffect } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, Alert,
    ActivityIndicator, Modal, TextInput,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { getGroup, deleteGroup, addMember, removeMember } from '../../services/groups'
import { useAuth } from '../../store/authStore'

const PERMISSIONS = ['admin', 'editor', 'reader']
const PERMISSION_LABELS = { admin: 'Admin', editor: 'Editor', reader: 'Lector' }
const PERMISSION_STYLES = {
    admin: { bg: '#FEE2E2', text: '#B91C1C' },
    editor: { bg: '#FEF3C7', text: '#B45309' },
    reader: { bg: '#D1FAE5', text: '#065F46' },
}

export default function GroupDetail() {
    const { id } = useLocalSearchParams()
    const router = useRouter()
    const { user } = useAuth()
    const [group, setGroup] = useState(null)
    const [loading, setLoading] = useState(true)
    const [myPermission, setMyPermission] = useState(null)
    const [showAddMember, setShowAddMember] = useState(false)
    const [newUserId, setNewUserId] = useState('')
    const [newPermission, setNewPermission] = useState('reader')
    const [adding, setAdding] = useState(false)

    useEffect(() => {
        loadGroup()
    }, [id])

    const loadGroup = async () => {
        try {
            const res = await getGroup(id)
            const g = res.data.group || res.data
            setGroup(g)
            const me = g.members?.find((m) => m.id_user === user?.id)
            setMyPermission(me?.permission)
        } catch {
            Alert.alert('Error', 'No se pudo cargar el grupo')
            router.back()
        } finally {
            setLoading(false)
        }
    }

    const handleAddMember = async () => {
        if (!newUserId.trim()) return
        setAdding(true)
        try {
            await addMember(id, parseInt(newUserId, 10), newPermission)
            setShowAddMember(false)
            setNewUserId('')
            setNewPermission('reader')
            loadGroup()
        } catch (error) {
            Alert.alert('Error', error.response?.data?.message || 'Error al agregar miembro')
        } finally {
            setAdding(false)
        }
    }

    const handleRemoveMember = (userId) => {
        Alert.alert('Remover miembro', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Remover',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await removeMember(id, userId)
                        loadGroup()
                    } catch {
                        Alert.alert('Error', 'No se pudo remover al miembro')
                    }
                },
            },
        ])
    }

    const handleDeleteGroup = () => {
        Alert.alert('Eliminar grupo', '¿Estás seguro? Esta acción no se puede deshacer.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteGroup(id)
                        router.back()
                    } catch {
                        Alert.alert('Error', 'No se pudo eliminar el grupo')
                    }
                },
            },
        ])
    }

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-white">
                <ActivityIndicator size="large" color="#534AB7" />
            </View>
        )
    }

    const isAdmin = myPermission === 'admin'

    return (
        <View className="flex-1 bg-white">
            <View className="flex-row items-center px-4 pt-14 pb-4 border-b border-gray-100">
                <TouchableOpacity onPress={() => router.back()} className="mr-3">
                    <Ionicons name="arrow-back" size={24} color="#111827" />
                </TouchableOpacity>
                <Text className="flex-1 text-lg font-semibold text-gray-900" numberOfLines={1}>
                    {group?.name}
                </Text>
                {isAdmin && (
                    <TouchableOpacity onPress={handleDeleteGroup}>
                        <Ionicons name="trash-outline" size={22} color="#EF4444" />
                    </TouchableOpacity>
                )}
            </View>

            <View className="px-4 py-3 bg-gray-50 border-b border-gray-100 flex-row items-center justify-between">
                <Text className="text-sm text-gray-600">
                    {group?.members?.length || 0} miembro(s)
                </Text>
                {isAdmin && (
                    <TouchableOpacity
                        className="flex-row items-center"
                        onPress={() => setShowAddMember(true)}
                    >
                        <Ionicons name="person-add-outline" size={16} color="#534AB7" />
                        <Text className="text-primary text-sm ml-1 font-medium">Agregar</Text>
                    </TouchableOpacity>
                )}
            </View>

            <FlatList
                data={group?.members || []}
                keyExtractor={(item) => String(item.id_user)}
                renderItem={({ item }) => {
                    const pStyle = PERMISSION_STYLES[item.permission] || {
                        bg: '#F3F4F6',
                        text: '#374151',
                    }
                    return (
                        <View className="flex-row items-center px-4 py-3 border-b border-gray-100">
                            <View className="w-10 h-10 rounded-full bg-primary-light items-center justify-center mr-3">
                                <Text className="text-primary font-bold text-sm">
                                    {String(item.id_user).charAt(0)}
                                </Text>
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-medium text-gray-900">
                                    Usuario #{item.id_user}
                                    {item.id_user === user?.id ? ' (yo)' : ''}
                                </Text>
                            </View>
                            <View
                                style={{ backgroundColor: pStyle.bg }}
                                className="rounded-lg px-2 py-1 mr-2"
                            >
                                <Text style={{ color: pStyle.text }} className="text-xs font-medium">
                                    {PERMISSION_LABELS[item.permission] || item.permission}
                                </Text>
                            </View>
                            {isAdmin && item.id_user !== user?.id && (
                                <TouchableOpacity onPress={() => handleRemoveMember(item.id_user)}>
                                    <Ionicons name="remove-circle-outline" size={22} color="#EF4444" />
                                </TouchableOpacity>
                            )}
                        </View>
                    )
                }}
                ListEmptyComponent={
                    <View className="items-center py-20">
                        <Ionicons name="people-outline" size={48} color="#D1D5DB" />
                        <Text className="text-gray-400 mt-3">No hay miembros</Text>
                    </View>
                }
            />

            <Modal visible={showAddMember} transparent animationType="slide">
                <View className="flex-1 justify-end bg-black/50">
                    <View className="bg-white rounded-t-2xl p-6">
                        <Text className="text-lg font-semibold text-gray-900 mb-4">
                            Agregar miembro
                        </Text>
                        <Text className="text-sm font-medium text-gray-600 mb-1">ID de usuario</Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 mb-4"
                            placeholder="Ej: 5"
                            value={newUserId}
                            onChangeText={setNewUserId}
                            keyboardType="numeric"
                            autoFocus
                        />
                        <Text className="text-sm font-medium text-gray-600 mb-2">Permiso</Text>
                        <View className="flex-row gap-2 mb-6">
                            {PERMISSIONS.map((p) => (
                                <TouchableOpacity
                                    key={p}
                                    onPress={() => setNewPermission(p)}
                                    className="flex-1 py-2 rounded-lg border items-center"
                                    style={{
                                        backgroundColor:
                                            newPermission === p ? '#534AB7' : '#fff',
                                        borderColor:
                                            newPermission === p ? '#534AB7' : '#D1D5DB',
                                    }}
                                >
                                    <Text
                                        className="text-xs font-medium"
                                        style={{
                                            color: newPermission === p ? '#fff' : '#374151',
                                        }}
                                    >
                                        {PERMISSION_LABELS[p]}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TouchableOpacity
                            className="bg-primary rounded-full py-3 items-center"
                            onPress={handleAddMember}
                            disabled={adding}
                        >
                            {adding
                                ? <ActivityIndicator color="#fff" />
                                : <Text className="text-white font-medium">Agregar</Text>
                            }
                        </TouchableOpacity>
                        <TouchableOpacity
                            className="mt-3 py-3 items-center"
                            onPress={() => setShowAddMember(false)}
                        >
                            <Text className="text-gray-500">Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}
