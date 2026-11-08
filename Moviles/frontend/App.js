import { AuthProvider } from './store/authStore'
import { AccessibilityProvider } from './store/accessibilityStore'
import Router from './Router'
import OfflineSyncManager from './services/OfflineSyncManager'
import { OfflineSyncProvider } from './store/offlineSyncStore'
import { ThemeProvider } from './store/themeStore'

export default function App() {
    return (
        <ThemeProvider>
            <AccessibilityProvider>
                <AuthProvider>
                    <OfflineSyncProvider>
                        <OfflineSyncManager />
                        <Router />
                    </OfflineSyncProvider>
                </AuthProvider>
            </AccessibilityProvider>
        </ThemeProvider>
    )
}
