import ReportForm from './views/private/ReportForm'
import { Text, View } from 'react-native'
import { InvitationProvider, useInvitations } from './store/invitationStore'
import { useAuth } from './store/authStore'
import { createStaticNavigation, DefaultTheme, DarkTheme } from '@react-navigation/native'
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
import { StatusBar } from 'expo-status-bar'
import { useTheme } from './store/themeStore'
import VerifyEmail from './views/public/VerifyEmail'
import ResetPassword from './views/public/ResetPassword'

function TabLayout({ children }) {
    const { user } = useAuth()
    return <InvitationProvider key={user?.id} enabled={Boolean(user?.id)}>{children}</InvitationProvider>
}

function ProfileIcon({ color, size }) {
    const { items } = useInvitations()
    const { colors } = useTheme()
    return <View>
        <Ionicons name="person" size={size} color={color} />
        {items.length > 0 && <Text accessibilityLabel={items.length + ' invitaciones pendientes'}
            style={{ position: 'absolute', left: 15, top: -5, minWidth: 17, borderRadius: 9, textAlign: 'center',
                fontSize: 11, color: colors.primaryText, backgroundColor: colors.primary }}>{items.length}</Text>}
    </View>
}

const MainTabs = createBottomTabNavigator({
    layout: props => <TabLayout {...props} />,
    screenOptions: {
        headerShown: false,
        tabBarLabelStyle: { fontFamily: 'SpaceGroteskMedium' },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
            height: 60,
            paddingBottom: 8,
            paddingTop: 4,
            borderTopWidth: 0.5,
        },
    },
    screens: {
        Home: {
            screen: Home,
            options: {
                tabBarLabel: 'Inicio',
                tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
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
                tabBarIcon: props => <ProfileIcon {...props} />,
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
        VerifyEmail: VerifyEmail,
        ForgotPassword: ForgotPassword,
        ResetPassword: ResetPassword,
        MainTabs: MainTabs,
        ReportForm,
        SongDetail: SongDetail,
        CreateSong: CreateSong,
        EditSong: EditSong,
        CollectionDetail: CollectionDetail,
        GroupDetail: GroupDetail,
    },
})

const Navigation = createStaticNavigation(RootStack)

export default function Router() {
    const { colors, isDark } = useTheme()
    const baseTheme = isDark ? DarkTheme : DefaultTheme

    const navigationTheme = {
        ...baseTheme,
        colors: {
            ...baseTheme.colors,
            primary: colors.primary,
            background: colors.background,
            card: colors.surface,
            text: colors.text,
            border: colors.border,
            notification: colors.error,
        },
    }

    return (
        <>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <Navigation theme={navigationTheme} />
        </>
    )
}
