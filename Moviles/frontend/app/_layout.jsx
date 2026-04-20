import "../global.css";
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from 'expo-router'
import { AuthProvider, useAuth } from '../store/authStore'
import { StatusBar } from 'expo-status-bar'

function RootLayoutNav() {
    const { user, loading } = useAuth()
    const segments = useSegments()
    const router = useRouter()

    useEffect(() => {
        if (loading) return

        const inAuthGroup = segments[0] === '(auth)'

        if (!user && !inAuthGroup) {
            router.replace('/(auth)/login')
        } else if (user && inAuthGroup) {
            router.replace('/(tabs)')
        }
    }, [user, loading, segments])

    return (
        <>
            <StatusBar style="auto" />
            <Stack screenOptions={{ headerShown: false }} />
        </>
    )
}

export default function RootLayout() {
    return (
        <AuthProvider>
            <RootLayoutNav />
        </AuthProvider>
    )
}