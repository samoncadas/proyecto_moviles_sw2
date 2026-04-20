import { TouchableOpacity, View, Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'

export default function SongCard({ song, onPress }) {
    const authors = song.authors?.map((a) => a.name).join(', ') || 'Sin autor'

    return (
        <TouchableOpacity
            className="bg-white border border-gray-100 rounded-xl p-4 flex-row items-center"
            style={{ shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 }}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View className="w-10 h-10 rounded-full bg-primary-light items-center justify-center mr-3">
                <Ionicons name="musical-note" size={18} color="#534AB7" />
            </View>
            <View className="flex-1">
                <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>
                    {song.name}
                </Text>
                <Text className="text-xs text-gray-500 mt-0.5" numberOfLines={1}>
                    {authors}
                </Text>
            </View>
            {song.tone && (
                <View className="bg-primary-light rounded-lg px-2 py-1 mr-2">
                    <Text className="text-xs font-medium text-primary">{song.tone}</Text>
                </View>
            )}
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
        </TouchableOpacity>
    )
}
