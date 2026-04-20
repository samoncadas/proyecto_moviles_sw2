import { TouchableOpacity, View, Text } from 'react-native'
import { Ionicons } from '@expo/vector-icons'

const PERMISSION_CONFIG = {
    admin: { label: 'Admin', bg: '#FEE2E2', text: '#B91C1C' },
    editor: { label: 'Editor', bg: '#FEF3C7', text: '#B45309' },
    reader: { label: 'Lector', bg: '#D1FAE5', text: '#065F46' },
}

export default function GroupCard({ group, onPress }) {
    const config = PERMISSION_CONFIG[group.permission] || {
        label: group.permission,
        bg: '#F3F4F6',
        text: '#374151',
    }

    return (
        <TouchableOpacity
            className="bg-white border border-gray-100 rounded-xl p-4 flex-row items-center"
            style={{ shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 }}
            onPress={onPress}
            activeOpacity={0.7}
        >
            <View className="w-10 h-10 rounded-full bg-primary-light items-center justify-center mr-3">
                <Ionicons name="people" size={18} color="#534AB7" />
            </View>
            <View className="flex-1">
                <Text className="text-sm font-semibold text-gray-900" numberOfLines={1}>
                    {group.name}
                </Text>
            </View>
            <View style={{ backgroundColor: config.bg }} className="rounded-lg px-2 py-1 mr-2">
                <Text style={{ color: config.text }} className="text-xs font-medium">
                    {config.label}
                </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#D1D5DB" />
        </TouchableOpacity>
    )
}
