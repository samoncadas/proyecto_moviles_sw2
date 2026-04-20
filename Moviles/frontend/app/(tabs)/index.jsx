import { useState, useEffect, useCallback } from 'react'
import {
    View, Text, FlatList, TouchableOpacity, TextInput,
    ActivityIndicator, Alert, RefreshControl,
} from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { getSongs } from '../../services/songs'
import SongCard from '../../components/SongCard'

export default function Home() {
    const [songs, setSongs] = useState([])
    const [search, setSearch] = useState('')
    const [loading, setLoading] = useState(true)
    const [refreshing, setRefreshing] = useState(false)
    const router = useRouter()

    const fetchSongs = useCallback(async (query = '') => {
        try {
            const res = await getSongs(query)
            setSongs(res.data)
        } catch {
            Alert.alert('Error', 'No se pudieron cargar las canciones')
        } finally {
            setLoading(false)
            setRefreshing(false)
        }
    }, [])

    useEffect(() => {
        fetchSongs()
    }, [])

    const handleSearch = (text) => {
        setSearch(text)
        fetchSongs(text)
    }

    return (
        <View className="flex-1 bg-white">
            <View className="px-4 pt-14 pb-4 bg-white">
                <Text className="text-2xl font-semibold text-gray-900 mb-4">Canciones</Text>
                <View className="flex-row items-center bg-gray-100 rounded-xl px-3 py-2">
                    <Ionicons name="search" size={18} color="#9CA3AF" />
                    <TextInput
                        className="flex-1 ml-2 text-sm text-gray-900"
                        placeholder="Buscar canciones..."
                        value={search}
                        onChangeText={handleSearch}
                    />
                    {search.length > 0 && (
                        <TouchableOpacity onPress={() => handleSearch('')}>
                            <Ionicons name="close-circle" size={18} color="#9CA3AF" />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {loading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color="#534AB7" />
                </View>
            ) : (
                <FlatList
                    data={songs}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                        <SongCard
                            song={item}
                            onPress={() => router.push(`/song/${item.id}`)}
                        />
                    )}
                    contentContainerStyle={{ padding: 16, gap: 12 }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => { setRefreshing(true); fetchSongs(search) }}
                            colors={['#534AB7']}
                        />
                    }
                    ListEmptyComponent={
                        <View className="items-center py-20">
                            <Ionicons name="musical-notes-outline" size={48} color="#D1D5DB" />
                            <Text className="text-gray-400 mt-3">No hay canciones aún</Text>
                        </View>
                    }
                />
            )}

            <TouchableOpacity
                className="absolute bottom-6 right-6 w-14 h-14 rounded-full bg-primary items-center justify-center"
                style={{ shadowColor: '#534AB7', shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 }}
                onPress={() => router.push('/song/create')}
            >
                <Ionicons name="add" size={28} color="#fff" />
            </TouchableOpacity>
        </View>
    )
}
