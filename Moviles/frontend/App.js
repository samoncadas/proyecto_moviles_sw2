import { AuthProvider } from './store/authStore'
import { AccessibilityProvider } from './store/accessibilityStore'
import Router from './Router'
import OfflineSyncManager from './services/OfflineSyncManager'

export default function App() {
    return (
        <AccessibilityProvider>
            <AuthProvider>
                <OfflineSyncManager />
                <Router />
            </AuthProvider>
        </AccessibilityProvider>
    )
}
