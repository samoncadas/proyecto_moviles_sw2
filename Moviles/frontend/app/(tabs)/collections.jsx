import { useState, useEffect, useCallback } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, Alert,
    ActivityIndicator, Modal, TextInput, RefreshControl,
} from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { getCollections, createCollection } from '../../services/collections'
import CollectionCard from '../../components/CollectionCard'

export default function Collections() {
    const [collections, setCollections] = useState([])
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const [showCreate, setShowCreate] = useState(false)
    const [newName, setNewName] = useState('')
    const [creating, setCreating] = useState(false)
    const router = useRouter()

    const fetchCollections = useCallback(async () => {
        try {
            const res = await getCollections()
            setCollections(res.data)
        } catch {
            Alert.alert('Error', 'No se pudieron cargar las colecciones')
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [])

    useEffect(() => {
        fetchCollections()
    }, [])

    const handleCreate = async () => {
        if (!newName.trim()) return
        setCreating(true)
        try {
            await createCollection({ name: newName.trim() })
            setNewName('')
            setShowCreate(false)
            fetchCollections()
        } catch {
            Alert.alert('Error', 'No se pudo crear la colección')
        } finally {
            setCreating(false)
        }
    }

    return (
        <View className="flex-1 bg-white">
            <View className="px-4 pt-14 pb-4 bg-white">
                <Text className="text-2xl font-semibold text-gray-900">Colecciones</Text>
            </View>

            {loading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color="#534AB7" />
                </View>
            ) : (
                <FlatList
                    data={collections}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                        <CollectionCard
                            collection={item}
                            onPress={() => router.push(`/collection/${item.id}`)}
                        />
                    )}
                    contentContainerStyle={{ padding: 16, gap: 12 }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => { setRefreshing(true); fetchCollections() }}
                            colors={['#534AB7']}
                        />
                    }
                    ListEmptyComponent={
                        <View className="items-center py-20">
                            <Ionicons name="albums-outline" size={48} color="#D1D5DB" />
                            <Text className="text-gray-400 mt-3">No tienes colecciones aún</Text>
                        </View>
                    }
                />
            )}

            <TouchableOpacity
                className="absolute bottom-6 right-6 w-14 h-14 rounded-full bg-primary items-center justify-center"
                style={{ shadowColor: '#534AB7', shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 }}
                onPress={() => setShowCreate(true)}
            >
                <Ionicons name="add" size={28} color="#fff" />
            </TouchableOpacity>

            <Modal visible={showCreate} transparent animationType="slide">
                <View className="flex-1 justify-end bg-black/50">
                    <View className="bg-white rounded-t-2xl p-6">
                        <Text className="text-lg font-semibold text-gray-900 mb-4">
                            Nueva colección
                        </Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900 mb-4"
                            placeholder="Nombre de la colección"
                            value={newName}
                            onChangeText={setNewName}
                            autoFocus
                        />
                        <TouchableOpacity
                            className="bg-primary rounded-full py-3 items-center"
                            onPress={handleCreate}
                            disabled={creating}
                        >
                            {creating
                                ? <ActivityIndicator color="#fff" />
                                : <Text className="text-white font-medium">Crear</Text>
                            }
                        </TouchableOpacity>
                        <TouchableOpacity
                            className="mt-3 py-3 items-center"
                            onPress={() => { setShowCreate(false); setNewName('') }}
                        >
                            <Text className="text-gray-500">Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}
