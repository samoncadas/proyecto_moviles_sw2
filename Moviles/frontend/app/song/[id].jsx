import { useState, useEffect } from 'react'
import {
    View, Text, ScrollView, TouchableOpacity, Alert,
    ActivityIndicator, Modal,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { getSong, deleteSong } from '../../services/songs'
import { transpose, getNotes } from '../../services/transpose'
import { getCollections, addSongToCollection } from '../../services/collections'
import ChordProViewer from '../../components/ChordProViewer'
import { useAuth } from '../../store/authStore'

export default function SongDetail() {
    const { id } = useLocalSearchParams()
    const { user } = useAuth()
    const router = useRouter()

    const [song, setSong] = useState(null)
    const [loading, setLoading] = useState(true)
    const [transposedLyric, setTransposedLyric] = useState(null)
    const [currentTone, setCurrentTone] = useState(null)
    const [notes, setNotes] = useState([])
    const [showTranspose, setShowTranspose] = useState(false)
    const [transposing, setTransposing] = useState(false)
    const [collections, setCollections] = useState([])
    const [showAddToCollection, setShowAddToCollection] = useState(false)

    useEffect(() => {
        loadSong()
        loadNotes()
    }, [id])

    const loadSong = async () => {
        try {
            const res = await getSong(id)
            setSong(res.data)
            setCurrentTone(res.data.tone)
        } catch {
            Alert.alert('Error', 'No se pudo cargar la canción')
            router.back()
        } finally {
            setLoading(false)
        }
    }

    const loadNotes = async () => {
        try {
            const res = await getNotes()
            setNotes(res.data.notes || [])
        } catch {}
    }

    const handleTranspose = async (targetTone) => {
        if (targetTone === currentTone) return
        setTransposing(true)
        try {
            const res = await transpose({
                id_song: song.id,
                lyric: transposedLyric || song.lyric,
                tone_origin: currentTone,
                tone_destiny: targetTone,
            })
            setTransposedLyric(res.data.letra_transpuesta)
            setCurrentTone(targetTone)
        } catch {
            Alert.alert('Error', 'No se pudo transponar la canción')
        } finally {
            setTransposing(false)
        }
    }

    const handleDelete = () => {
        Alert.alert('Eliminar canción', '¿Estás seguro? Esta acción no se puede deshacer.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteSong(id)
                        router.back()
                    } catch {
                        Alert.alert('Error', 'No se pudo eliminar la canción')
                    }
                },
            },
        ])
    }

    const openAddToCollection = async () => {
        try {
            const res = await getCollections()
            setCollections(res.data)
        } catch {}
        setShowAddToCollection(true)
    }

    const handleAddToCollection = async (collectionId) => {
        try {
            await addSongToCollection(collectionId, song.id)
            Alert.alert('Éxito', 'Canción agregada a la colección')
            setShowAddToCollection(false)
        } catch (error) {
            Alert.alert('Error', error.response?.data?.message || 'Error al agregar')
        }
    }

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-white">
                <ActivityIndicator size="large" color="#534AB7" />
            </View>
        )
    }

    const displayLyric = transposedLyric || song?.lyric
    const isOwner = song?.id_user === user?.id

    return (
        <View className="flex-1 bg-white">
            {/* Header */}
            <View className="flex-row items-center px-4 pt-14 pb-4 border-b border-gray-100">
                <TouchableOpacity onPress={() => router.back()} className="mr-3">
                    <Ionicons name="arrow-back" size={24} color="#111827" />
                </TouchableOpacity>
                <View className="flex-1">
                    <Text className="text-lg font-semibold text-gray-900" numberOfLines={1}>
                        {song.name}
                    </Text>
                    <Text className="text-xs text-gray-500">
                        {song.authors?.map((a) => a.name).join(', ') || 'Sin autor'}
                    </Text>
                </View>
                <TouchableOpacity className="mr-3" onPress={openAddToCollection}>
                    <Ionicons name="add-circle-outline" size={24} color="#534AB7" />
                </TouchableOpacity>
                {isOwner && (
                    <>
                        <TouchableOpacity
                            className="mr-3"
                            onPress={() => router.push(`/song/edit/${id}`)}
                        >
                            <Ionicons name="pencil-outline" size={22} color="#534AB7" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={handleDelete}>
                            <Ionicons name="trash-outline" size={22} color="#EF4444" />
                        </TouchableOpacity>
                    </>
                )}
            </View>

            {/* Transpose bar */}
            <View className="flex-row items-center px-4 py-3 bg-primary-light">
                <Text className="text-xs font-medium text-primary">Tono: {currentTone}</Text>
                <TouchableOpacity
                    className="ml-auto flex-row items-center"
                    onPress={() => setShowTranspose(!showTranspose)}
                >
                    <Ionicons name="swap-vertical" size={16} color="#534AB7" />
                    <Text className="text-xs font-medium text-primary ml-1">Transponer</Text>
                </TouchableOpacity>
            </View>

            {/* Note picker */}
            {showTranspose && (
                <View className="px-4 py-3 border-b border-gray-100 flex-row flex-wrap gap-2">
                    {transposing ? (
                        <ActivityIndicator color="#534AB7" />
                    ) : (
                        notes.map((note) => (
                            <TouchableOpacity
                                key={note}
                                onPress={() => handleTranspose(note)}
                                style={{
                                    backgroundColor: currentTone === note ? '#534AB7' : '#fff',
                                    borderColor: currentTone === note ? '#534AB7' : '#D1D5DB',
                                    borderWidth: 1,
                                    borderRadius: 999,
                                    paddingHorizontal: 12,
                                    paddingVertical: 4,
                                }}
                            >
                                <Text
                                    style={{
                                        fontSize: 12,
                                        fontWeight: '500',
                                        color: currentTone === note ? '#fff' : '#374151',
                                    }}
                                >
                                    {note}
                                </Text>
                            </TouchableOpacity>
                        ))
                    )}
                </View>
            )}

            {/* Lyrics */}
            <ScrollView className="flex-1 px-4 pt-4">
                <ChordProViewer lyrics={displayLyric} />
                <View className="h-10" />
            </ScrollView>

            {/* Add to collection modal */}
            <Modal visible={showAddToCollection} transparent animationType="slide">
                <View className="flex-1 justify-end bg-black/50">
                    <View className="bg-white rounded-t-2xl p-4 max-h-96">
                        <Text className="text-lg font-semibold text-gray-900 mb-4">
                            Agregar a colección
                        </Text>
                        {collections.length === 0 ? (
                            <Text className="text-gray-400 text-sm text-center py-4">
                                No tienes colecciones
                            </Text>
                        ) : (
                            <ScrollView>
                                {collections.map((col) => (
                                    <TouchableOpacity
                                        key={col.id}
                                        className="py-3 border-b border-gray-100 flex-row items-center"
                                        onPress={() => handleAddToCollection(col.id)}
                                    >
                                        <Ionicons name="albums-outline" size={18} color="#534AB7" />
                                        <Text className="ml-3 text-gray-800">{col.name}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        )}
                        <TouchableOpacity
                            className="mt-4 py-3 items-center"
                            onPress={() => setShowAddToCollection(false)}
                        >
                            <Text className="text-gray-500">Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}
