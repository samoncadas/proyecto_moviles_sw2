import { useFonts } from 'expo-font'
import { Righteous_400Regular } from '@expo-google-fonts/righteous/400Regular'
import { SpaceGrotesk_400Regular } from '@expo-google-fonts/space-grotesk/400Regular'
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium'
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold'
import { AuthProvider, useAuth } from './store/authStore'
import { AccessibilityProvider } from './store/accessibilityStore'
import Router from './Router'
import OfflineSyncManager from './services/OfflineSyncManager'
import { OfflineSyncProvider } from './store/offlineSyncStore'
import { ThemeProvider } from './store/themeStore'
import { FeedbackProvider } from './store/feedbackStore'

function SessionContent() {
    const { user } = useAuth()
    return (
        <OfflineSyncProvider key={user?.id ?? 'guest'}>
            <OfflineSyncManager />
            <Router />
        </OfflineSyncProvider>
    )
}

export default function App() {
    const [ready, error] = useFonts({
        Righteous: Righteous_400Regular,
        SpaceGrotesk: SpaceGrotesk_400Regular,
        SpaceGroteskMedium: SpaceGrotesk_500Medium,
        SpaceGroteskBold: SpaceGrotesk_700Bold,
    })
    if (!ready && !error) return null

    return (
        <ThemeProvider>
            <AccessibilityProvider>
                <AuthProvider>
                    <FeedbackProvider>
                        <SessionContent />
                    </FeedbackProvider>
                </AuthProvider>
            </AccessibilityProvider>
        </ThemeProvider>
    )
}
