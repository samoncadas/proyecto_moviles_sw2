import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import  AsyncStorage from '@react-native-async-storage/async-storage'
import { themes } from '../styles/theme'

const ThemeContext = createContext(null)
const THEME_STORAGE_KEY = '@chordLyrics:theme'

export function ThemeProvider({ children }) {
    const [mode, setmode] = useState('light')

    useEffect(() => {
        let isMounted = true

        const loadTheme = async () => {
            try{
                const savedMode = await AsyncStorage.getItem(THEME_STORAGE_KEY)

                if(isMounted && (savedMode === 'light' || savedMode === 'dark')){
                    setmode(savedMode)
                }
            } catch{
                // Si no se puede leer la preferencia, se mantiene en modo claro
            }
        }

        loadTheme()

        return () => {
            isMounted = false
        }
    }, [])

    const toggleTheme = useCallback(async () => {
        const nextMode = mode === 'dark' ? 'light' : 'dark'
        setmode(nextMode)

        try{
            await AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode)
        } catch {
            //El modo cambia aunque no se puede guardar la preferencia
        }
    }, [mode])

    const value = useMemo(() => ({
        mode,
        isDark: mode === 'dark',
        colors: themes[mode],
        toggleTheme,
    }), [mode, toggleTheme])

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    )
}

export function useTheme() {
    const context = useContext(ThemeContext)

    if(!context){
        throw new Error('useTheme debe usarse dentro de ThemeProvider')
    }

    return context
}