import { TouchableOpacity, View, Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'

export default function CollectionCard({ collection, onPress }) {
    return (
        <TouchableOpacity
            className="bg-white border border-gray-100 rounded-xl p-4 flex-row items-center"
            style={{ shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 }}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View className="w-10 h-10 rounded-full bg-primary-light items-center justify-center mr-3">
                <Ionicons name="albums" size={18} color="#534AB7" />
            </View>
            <View className="flex-1">
                <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>
                    {collection.name}
                </Text>
                {collection.id_group && (
                    <Text className="text-xs text-gray-500 mt-0.5">Colección de grupo</Text>
                )}
            </View>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
        </TouchableOpacity>
    )
}
