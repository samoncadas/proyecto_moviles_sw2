import {useState} from 'react'
import{
    Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet
} from 'react-native'
import {spacing, radius} from '../styles/theme'
import { useTheme } from '../store/themeStore' 

const ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const QUALITIES = ['', 'm', '7', 'maj7', 'm7', 'sus4', 'dim', 'aug']

export default function ChordPicker({visible, onClose, onInsert}) {
    const [root, setRoot] = useState('C')
    const [quality, setQuality] = useState('')
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const chord = `${root}${quality}`

    return(
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <View style={styles.sheet}>
                    <Text style={styles.title}>Insertar acorde</Text>

                    <Text style={styles.label}>Nota</Text>
                    <View style={styles.options}>
                        {ROOTS.map((note) => (
                            <TouchableOpacity
                                key={note}
                                style={[
                                    styles.option,
                                    root === note && styles.optionActive,
                                ]}
                                onPress={() => setRoot(note)}
                            >
                                <Text
                                    style={[
                                        styles.optionText,
                                        root === note && styles.optionTextActive,
                                    ]}
                                >
                                    {note}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <Text style={styles.label}>Tipo</Text>
                    <View style={styles.options}>
                        {QUALITIES.map((item) => (
                            <TouchableOpacity
                                key={item || 'major'}
                                style={[
                                    styles.option,
                                    quality === item && styles.optionActive,
                                ]}
                                onPress={() => setQuality(item)}
                            >
                                <Text
                                    style={[
                                        styles.optionText,
                                        quality === item && styles.optionTextActive,
                                    ]}
                                >
                                    {item || 'Mayor'}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <Text style={styles.preview}>
                        Se insertará: [{chord}]
                    </Text>

                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={onClose}
                        >
                            <Text style={styles.cancelText}>Cancelar</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.insertButton}
                            onPress={() => onInsert(chord)}
                        >
                            <Text style={styles.insertText}>Insertar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    )
}
const createStyles = (colors) => StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    sheet: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
        padding: spacing.lg,
        gap: spacing.md,
    },
    title: { fontSize: 18, fontFamily: 'Righteous', color: colors.text },
    label: { fontSize: 14, fontFamily: 'SpaceGroteskMedium', color: colors.text },
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    option: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.full,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
    },
    optionActive: {
        backgroundColor: colors.primaryFill,
        borderColor: colors.primary,
    },
    optionText: { color: colors.text, fontFamily: 'SpaceGroteskMedium' },
    optionTextActive: { color: colors.primaryText },
    preview: { fontSize: 15, fontFamily: 'SpaceGroteskBold', color: colors.primary },
    footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
    cancelButton: { padding: spacing.md },
    cancelText: { color: colors.textSecondary, fontFamily: 'SpaceGroteskMedium' },
    insertButton: {
        borderRadius: radius.full,
        backgroundColor: colors.primaryFill,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
    },
    insertText: { color: colors.primaryText, fontFamily: 'SpaceGroteskBold' },
})