import "../global.css";
import { useEffect } from "react";
import {Stack} from 'expo-router'
import {AuthProvider} from '../store/authStore'
import {StatusBar} from 'expo-status-bar'

export default function RootLayout(){
    return(
        <AuthProvider>
            <StatusBar style = "auto" />
            <Stack screenOptions={{headerShown: false}}/>
        </AuthProvider>
    )
}