import { AuthProvider } from './store/authStore'
import { AccessibilityProvider } from './store/accessibilityStore'
import Router from './Router'

export default function App() {
    return (
        <AccessibilityProvider>
            <AuthProvider>
                <Router />
            </AuthProvider>
        </AccessibilityProvider>
    )
}
