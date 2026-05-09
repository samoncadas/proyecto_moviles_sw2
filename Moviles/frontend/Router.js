import { createStaticNavigation } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { Ionicons } from '@expo/vector-icons'

import Login from './views/public/Login'
import Register from './views/public/Register'
import ForgotPassword from './views/public/ForgotPassword'

import Home from './views/private/Home'
import Collections from './views/private/Collections'
import Groups from './views/private/Groups'
import Profile from './views/private/Profile'
import SongDetail from './views/private/SongDetail'
import CreateSong from './views/private/CreateSong'
import EditSong from './views/private/EditSong'
import CollectionDetail from './views/private/CollectionDetail'
import GroupDetail from './views/private/GroupDetail'

const MainTabs = createBottomTabNavigator({
    screenOptions: {
        headerShown: false,
        tabBarActiveTintColor: '#534AB7',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: {
            height: 60,
            paddingBottom: 8,
            paddingTop: 4,
            borderTopWidth: 0.5,
            borderTopColor: '#E5E7EB',
            backgroundColor: '#fff',
        },
    },
    screens: {
        Home: {
            screen: Home,
            options: {
                tabBarLabel: 'Inicio',
                tabBarIcon: ({ color, size }) => <Ionicons name="musical-notes" size={size} color={color} />,
            },
        },
        Collections: {
            screen: Collections,
            options: {
                tabBarLabel: 'Colecciones',
                tabBarIcon: ({ color, size }) => <Ionicons name="albums" size={size} color={color} />,
            },
        },
        Groups: {
            screen: Groups,
            options: {
                tabBarLabel: 'Grupos',
                tabBarIcon: ({ color, size }) => <Ionicons name="people" size={size} color={color} />,
            },
        },
        Profile: {
            screen: Profile,
            options: {
                tabBarLabel: 'Perfil',
                tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
            },
        },
    },
})

const RootStack = createNativeStackNavigator({
    initialRouteName: 'Login',
    screenOptions: { headerShown: false },
    screens: {
        Login: Login,
        Register: Register,
        ForgotPassword: ForgotPassword,
        MainTabs: MainTabs,
        SongDetail: SongDetail,
        CreateSong: CreateSong,
        EditSong: EditSong,
        CollectionDetail: CollectionDetail,
        GroupDetail: GroupDetail,
    },
})

const Navigation = createStaticNavigation(RootStack)

export default function Router() {
    return <Navigation />
}
