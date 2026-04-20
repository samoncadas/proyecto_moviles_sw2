import { useState, useEffect } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, Alert,
    ActivityIndicator, ScrollView,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { getCollection, deleteCollection, removeSongFromCollection } from '../../services/collections'
import { getSong } from '../../services/songs'
import SongCard from '../../components/SongCard'

export default function CollectionDetail() {
    const { id } = useLocalSearchParams()
    const router = useRouter()
    const [collection, setCollection] = useState(null)
    const [songs, setSongs] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadCollection()
    }, [id])

    const loadCollection = async () => {
        try {
            const res = await getCollection(id)
            const col = res.data.collection || res.data
            setCollection(col)
            if (col.songs?.length > 0) {
                const details = await Promise.all(
                    col.songs.map((s) =>
                        getSong(s.id_song)
                            .then((r) => r.data)
                            .catch(() => null)
                    )
                )
                setSongs(details.filter(Boolean))
            }
        } catch {
            Alert.alert('Error', 'No se pudo cargar la colección')
            router.back()
        } finally {
            setLoading(false)
        }
    }

    const handleRemoveSong = (songId) => {
        Alert.alert('Quitar canción', '¿Quitar esta canción de la colección?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Quitar',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await removeSongFromCollection(id, songId)
                        setSongs((prev) => prev.filter((s) => s.id !== songId))
                    } catch {
                        Alert.alert('Error', 'No se pudo quitar la canción')
                    }
                },
            },
        ])
    }

    const handleDelete = () => {
        Alert.alert('Eliminar colección', '¿Estás seguro?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteCollection(id)
                        router.back()
                    } catch {
                        Alert.alert('Error', 'No se pudo eliminar la colección')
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

    return (
        <View className="flex-1 bg-white">
            <View className="flex-row items-center px-4 pt-14 pb-4 border-b border-gray-100">
                <TouchableOpacity onPress={() => router.back()} className="mr-3">
                    <Ionicons name="arrow-back" size={24} color="#111827" />
                </TouchableOpacity>
                <Text
                    className="flex-1 text-lg font-semibold text-gray-900"
                    numberOfLines={1}
                >
                    {collection?.name}
                </Text>
                <TouchableOpacity onPress={handleDelete}>
                    <Ionicons name="trash-outline" size={22} color="#EF4444" />
                </TouchableOpacity>
            </View>

            <FlatList
                data={songs}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => (
                    <View className="flex-row items-center px-4">
                        <View className="flex-1">
                            <SongCard
                                song={item}
                                onPress={() => router.push(`/song/${item.id}`)}
                            />
                        </View>
                        <TouchableOpacity
                            className="ml-2 p-2"
                            onPress={() => handleRemoveSong(item.id)}
                        >
                            <Ionicons name="remove-circle-outline" size={22} color="#EF4444" />
                        </TouchableOpacity>
                    </View>
                )}
                contentContainerStyle={{ paddingVertical: 16, gap: 12 }}
                ListEmptyComponent={
                    <View className="items-center py-20">
                        <Ionicons name="musical-notes-outline" size={48} color="#D1D5DB" />
                        <Text className="text-gray-400 mt-3">Esta colección está vacía</Text>
                        <Text className="text-xs text-gray-400 mt-1">
                            Agrega canciones desde el detalle de cada canción
                        </Text>
                    </View>
                }
            />
        </View>
    )
}
