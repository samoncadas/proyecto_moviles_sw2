import { AuthProvider } from './store/authStore'
import { AccessibilityProvider } from './store/accessibilityStore'
import Router from './Router'
import OfflineSyncManager from './services/OfflineSyncManager'
import { OfflineSyncProvider } from './store/offlineSyncStore'

export default function App() {
    return (
        <AccessibilityProvider>
            <AuthProvider>
                <OfflineSyncProvider>
                    <OfflineSyncManager />
                    <Router />
                </OfflineSyncProvider>
            </AuthProvider>
        </AccessibilityProvider>
    )
}
