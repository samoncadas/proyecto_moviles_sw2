import { createContext, useContext, useEffect, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'

const AccessibilityContext = createContext(null)
const FONT_SCALE_KEY = '@app/song-font-scale'
const MIN_FONT_SCALE = 0.8
const MAX_FONT_SCALE = 1.6
const FONT_SCALE_STEP = 0.1

export function AccessibilityProvider({ children }) {
    const [fontScale, setFontScale] = useState(1)

    useEffect(() => {
        AsyncStorage.getItem(FONT_SCALE_KEY).then((storedScale) => {
            const parsedScale = Number(storedScale)
            if (Number.isFinite(parsedScale) && parsedScale >= MIN_FONT_SCALE && parsedScale <= MAX_FONT_SCALE) {
                setFontScale(parsedScale)
            }
        }).catch(() => {})
    }, [])

    const updateFontScale = (nextScale) => {
        const boundedScale = Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, nextScale))
        setFontScale(boundedScale)
        AsyncStorage.setItem(FONT_SCALE_KEY, String(boundedScale)).catch(() => {})
    }

    const increaseFontSize = () => updateFontScale(Number((fontScale + FONT_SCALE_STEP).toFixed(1)))
    const decreaseFontSize = () => updateFontScale(Number((fontScale - FONT_SCALE_STEP).toFixed(1)))
    const resetFontSize = () => updateFontScale(1)

    return (
        <AccessibilityContext.Provider value={{
            fontScale,
            canIncreaseFontSize: fontScale < MAX_FONT_SCALE,
            canDecreaseFontSize: fontScale > MIN_FONT_SCALE,
            increaseFontSize,
            decreaseFontSize,
            resetFontSize,
        }}>
            {children}
        </AccessibilityContext.Provider>
    )
}

export const useAccessibility = () => useContext(AccessibilityContext)
