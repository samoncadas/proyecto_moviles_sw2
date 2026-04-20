import { useState, useEffect } from 'react'
import {
    View, Text, TextInput, ScrollView, TouchableOpacity,
    Alert, ActivityIndicator, Modal, FlatList,
} from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { getSong, updateSong, getAuthors, createAuthor } from '../../../services/songs'

const TONES = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B']

export default function EditSong() {
    const { id } = useLocalSearchParams()
    const router = useRouter()
    const [name, setName] = useState('')
    const [lyric, setLyric] = useState('')
    const [tone, setTone] = useState('C')
    const [selectedAuthors, setSelectedAuthors] = useState([])
    const [authors, setAuthors] = useState([])
    const [newAuthor, setNewAuthor] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [showTonePicker, setShowTonePicker] = useState(false)
    const [showAuthorModal, setShowAuthorModal] = useState(false)

    useEffect(() => {
        Promise.all([getSong(id), getAuthors()])
            .then(([songRes, authorsRes]) => {
                const song = songRes.data
                setName(song.name)
                setLyric(song.lyric)
                setTone(song.tone)
                setSelectedAuthors(song.authors || [])
                setAuthors(authorsRes.data)
            })
            .catch(() => {
                Alert.alert('Error', 'No se pudo cargar la canción')
                router.back()
            })
            .finally(() => setLoading(false))
    }, [id])

    const handleAddAuthor = async () => {
        if (!newAuthor.trim()) return
        try {
            const res = await createAuthor(newAuthor.trim())
            const author = res.data.author
            setAuthors((prev) => [...prev, author])
            setSelectedAuthors((prev) => [...prev, author])
        } catch (error) {
            if (error.response?.status === 409) {
                const existing = authors.find(
                    (a) => a.name.toLowerCase() === newAuthor.toLowerCase()
                )
                if (existing && !selectedAuthors.find((a) => a.id === existing.id)) {
                    setSelectedAuthors((prev) => [...prev, existing])
                }
            }
        } finally {
            setNewAuthor('')
        }
    }

    const toggleAuthor = (author) => {
        setSelectedAuthors((prev) =>
            prev.find((a) => a.id === author.id)
                ? prev.filter((a) => a.id !== author.id)
                : [...prev, author]
        )
    }

    const handleSave = async () => {
        if (!name.trim() || !lyric.trim()) {
            Alert.alert('Error', 'El nombre y la letra son requeridos')
            return
        }
        setSaving(true)
        try {
            await updateSong(id, {
                name: name.trim(),
                lyric: lyric.trim(),
                tone,
                author_ids: selectedAuthors.map((a) => a.id),
            })
            router.back()
        } catch (error) {
            Alert.alert('Error', error.response?.data?.message || 'Error al guardar')
        } finally {
            setSaving(false)
        }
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
                    <Ionicons name="close" size={24} color="#111827" />
                </TouchableOpacity>
                <Text className="flex-1 text-lg font-semibold text-gray-900">Editar canción</Text>
                <TouchableOpacity onPress={handleSave} disabled={saving}>
                    {saving
                        ? <ActivityIndicator color="#534AB7" size="small" />
                        : <Text className="text-primary font-semibold">Guardar</Text>
                    }
                </TouchableOpacity>
            </View>

            <ScrollView className="flex-1 px-4 pt-4" keyboardShouldPersistTaps="handled">
                <View className="gap-4">
                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">Nombre *</Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900"
                            value={name}
                            onChangeText={setName}
                        />
                    </View>

                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">Tono</Text>
                        <TouchableOpacity
                            className="border border-gray-300 rounded-lg px-4 py-3 flex-row items-center justify-between"
                            onPress={() => setShowTonePicker(true)}
                        >
                            <Text className="text-sm text-gray-900">{tone}</Text>
                            <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
                        </TouchableOpacity>
                    </View>

                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">Autores</Text>
                        <TouchableOpacity
                            className="border border-gray-300 rounded-lg px-4 py-3 flex-row items-center justify-between"
                            onPress={() => setShowAuthorModal(true)}
                        >
                            <Text className="text-sm text-gray-500 flex-1" numberOfLines={1}>
                                {selectedAuthors.length > 0
                                    ? selectedAuthors.map((a) => a.name).join(', ')
                                    : 'Seleccionar autores'}
                            </Text>
                            <Ionicons name="chevron-down" size={16} color="#9CA3AF" />
                        </TouchableOpacity>
                    </View>

                    <View>
                        <Text className="text-sm font-medium text-gray-600 mb-1">Letra *</Text>
                        <TextInput
                            className="border border-gray-300 rounded-lg px-4 py-3 text-sm text-gray-900"
                            value={lyric}
                            onChangeText={setLyric}
                            multiline
                            textAlignVertical="top"
                            style={{ minHeight: 200 }}
                        />
                    </View>
                </View>
                <View className="h-10" />
            </ScrollView>

            <Modal visible={showTonePicker} transparent animationType="slide">
                <View className="flex-1 justify-end bg-black/50">
                    <View className="bg-white rounded-t-2xl p-4" style={{ maxHeight: 400 }}>
                        <Text className="text-lg font-semibold text-gray-900 mb-4">Tono</Text>
                        <FlatList
                            data={TONES}
                            keyExtractor={(item) => item}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    className="py-3 border-b border-gray-100 flex-row items-center justify-between"
                                    onPress={() => { setTone(item); setShowTonePicker(false) }}
                                >
                                    <Text className="text-gray-800">{item}</Text>
                                    {tone === item && (
                                        <Ionicons name="checkmark" size={18} color="#534AB7" />
                                    )}
                                </TouchableOpacity>
                            )}
                        />
                        <TouchableOpacity
                            className="mt-4 py-3 items-center"
                            onPress={() => setShowTonePicker(false)}
                        >
                            <Text className="text-gray-500">Cancelar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal visible={showAuthorModal} transparent animationType="slide">
                <View className="flex-1 justify-end bg-black/50">
                    <View className="bg-white rounded-t-2xl p-4" style={{ maxHeight: 400 }}>
                        <Text className="text-lg font-semibold text-gray-900 mb-4">Autores</Text>
                        <View className="flex-row items-center border border-gray-300 rounded-lg px-3 mb-3">
                            <TextInput
                                className="flex-1 py-2 text-sm text-gray-900"
                                placeholder="Agregar nuevo autor..."
                                value={newAuthor}
                                onChangeText={setNewAuthor}
                            />
                            <TouchableOpacity onPress={handleAddAuthor}>
                                <Ionicons name="add-circle" size={24} color="#534AB7" />
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={authors}
                            keyExtractor={(item) => String(item.id)}
                            renderItem={({ item }) => {
                                const selected = !!selectedAuthors.find((a) => a.id === item.id)
                                return (
                                    <TouchableOpacity
                                        className="py-3 border-b border-gray-100 flex-row items-center justify-between"
                                        onPress={() => toggleAuthor(item)}
                                    >
                                        <Text className="text-gray-800">{item.name}</Text>
                                        {selected && (
                                            <Ionicons name="checkmark" size={18} color="#534AB7" />
                                        )}
                                    </TouchableOpacity>
                                )
                            }}
                        />
                        <TouchableOpacity
                            className="mt-4 py-3 items-center"
                            onPress={() => setShowAuthorModal(false)}
                        >
                            <Text className="text-primary font-medium">Listo</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    )
}
