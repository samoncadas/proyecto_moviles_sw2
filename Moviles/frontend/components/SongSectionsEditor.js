import { useRef, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { spacing, radius } from "../styles/theme";
import { useTheme } from "../store/themeStore";
import ChordPicker from "./ChordPicker";

const SECTION_TYPES = ["Intro", "Verso", "Pre-coro", "Coro", "Puente", "Outro"];

function makeSection(type, sections){
    const count = sections.filter(section => section.type === type).length+1;
    const title = count === 1 && ['Intro', 'Outro'].includes(type) ? type : `${type} ${count}`;
    return {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        type,
        title,
        lyric: '',
    }
}

export default function SongSectionsEditor({ sections, onChange, fontScale = 1 }) {
    const [customType, setCustomType] = useState('');
    const [chordSectionId, setChordSectionId] = useState(null)
    const [selections, setSelections] = useState({})
    const inputRefs = useRef({})
    const { colors } = useTheme()
    const styles = createStyles(colors)

    const addSection = (type) => {
        const cleanType = type.trim()
        if(!cleanType) return

        onChange([...sections, makeSection(cleanType, sections)])
        setCustomType('')
    }

    const updateLyric = (id, lyric) => {
        onChange(sections.map((section) =>
            section.id === id ? { ...section, lyric } : section
        ))
    }

    const moveSection = (index, direction) => {
        const next = [...sections]
        const target = index + direction

        if (target < 0 || target >= next.length) return

        ;[next[index], next[target]] = [next[target], next[index]]
        onChange(next)
    }

    const removeSection = (id) => {
        onChange(sections.filter((section) => section.id !== id))
    }

    const insertChord = (chord) => {
        const section = sections.find((item) => item.id === chordSectionId)
        if(!section) return

        const selection = selections[chordSectionId] || {
            start: section.lyric.length,
            end: section.lyric.length
        }

        const start = selection.start
        const end = selection.end
        const chordText = `[${chord}]`
        const nextLyric =
            section.lyric.slice(0, start) +
            chordText +
            section.lyric.slice(end)
        const cursor = start + chordText.length

        updateLyric(chordSectionId, nextLyric)
        setSelections((previous) => ({
            ...previous,
            [chordSectionId]: {start: cursor, end: cursor}
        }))

        const input = inputRefs.current[chordSectionId]
        setChordSectionId(null)

        requestAnimationFrame(() => input?.focus())
    }

    return(
        <View style={styles.container}>
            <Text style={styles.heading}>Estructura de la Canción</Text>
            <Text style={styles.hint}>Agrega las partes en el orden en que aparecerán en la canción</Text>
            
            <View style={styles.typeButtons}>
                {SECTION_TYPES.map((type) => (
                    <TouchableOpacity
                        key={type}
                        style={styles.typeButton}
                        onPress={() => addSection(type)}
                        accessibilityRole="button"
                        accessibilityLabel={`Agregar ${type}`}
                    >
                        <Ionicons name="add" size={16} color={colors.primary}/>
                        <Text style={styles.typeButtonText}>{type}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <View style={styles.customRow}>
                <TextInput
                    style={styles.customInput}
                    value={customType}
                    onChangeText={setCustomType}
                    placeholder="Otra sección..."
                    placeholderTextColor={colors.textMuted}
                />
                <TouchableOpacity
                    style={styles.customButton}
                    onPress={() => addSection(customType)}
                    accessibilityRole="button"
                    accessibilityLabel="Agregar sección personalizada"
                >
                    <Text style={styles.customButtonText}>Agregar</Text>
                </TouchableOpacity>
            </View>

            {sections.length === 0 ? (
                <Text style={styles.empty}>
                    Todavía no hay secciones. Agreag una para comenzar
                </Text>
            ) : sections.map((section, index) => (
                <View key={section.id} style={styles.sectionCard}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>{section.title}</Text>

                        <View style={styles.actions}>
                            <TouchableOpacity
                                onPress={() => moveSection(index, -1)}
                                disabled={index === 0}
                                accessibilityRole="button"
                                accessibilityLabel={`Subir ${section.title}`}
                            >
                                <Ionicons
                                    name="arrow-up-circle-outline"
                                    size={24}
                                    color={index === 0 ? colors.textMuted : colors.primary}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => moveSection(index, 1)}
                                disabled={index === sections.length - 1}
                                accessibilityRole="button"
                                accessibilityLabel={`Bajar ${section.title}`}
                            >
                                <Ionicons
                                    name="arrow-down-circle-outline"
                                    size={24}
                                    color={index === sections.length -1 ? colors.textMuted : colors.primary}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => removeSection(section.id)}
                                accessibilityRole="button"
                                accessibilityLabel={`Quitar ${section.title}`}
                            >
                                <Ionicons
                                    name="trash-outline"
                                    size={22}
                                    color={colors.error}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                    
                    <TouchableOpacity
                        style={styles.chordButton}
                        onPress={() => setChordSectionId(section.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Insertar acorde en ${section.title}`}
                    >
                        <Ionicons name="musical-note" size={16} color={colors.primary}/>
                        <Text style={styles.chordButtonText}>Insertar acorde</Text>
                    </TouchableOpacity>

                    <TextInput
                        ref={(input) => {
                            inputRefs.current[section.id] = input
                        }}
                        style={[styles.textarea, {fontSize: 15 * fontScale}]}
                        value={section.lyric}
                        selection={selections[section.id]}
                        onSelectionChange={({nativeEvent}) => {
                            setSelections((previous) => ({
                                ...previous,
                                [section.id]: nativeEvent.selection,
                            }))
                        }}
                        onChangeText={(text) => updateLyric(section.id, text)}
                        placeholder={`Escribe aqui la letra de ${section.title} en formato ChordPro`}
                        placeholderTextColor={colors.textMuted}
                        multiline
                        textAlignVertical="top"
                    />
                </View>
            ))}
            <ChordPicker
                visible={chordSectionId !== null}
                onClose={() => setChordSectionId(null)}
                onInsert={insertChord}
            />
        </View>

    )
}

const createStyles = (colors) => StyleSheet.create({
    container: { gap: spacing.sm },
    heading: { fontSize: 16, fontFamily: 'SpaceGroteskBold', color: colors.text },
    hint: { fontFamily: 'SpaceGrotesk', fontSize: 13, color: colors.textSecondary },
    typeButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    typeButton: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.full,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
    },
    typeButtonText: { color: colors.primary, fontSize: 13, fontFamily: 'SpaceGroteskMedium' },
    customRow: { flexDirection: 'row', gap: spacing.sm },
    customInput: {
        flex: 1,
        height: 44,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        color: colors.text,
        backgroundColor: colors.background,
    },
    customButton: {
        paddingHorizontal: spacing.md,
        borderRadius: radius.md,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
    },
    customButtonText: { color: colors.primary, fontFamily: 'SpaceGroteskBold' },
    empty: { color: colors.textMuted, paddingVertical: spacing.sm },
    sectionCard: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: spacing.sm,
        gap: spacing.sm,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    sectionTitle: { flex: 1, fontSize: 15, fontFamily: 'SpaceGroteskBold', color: colors.text },
    actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    textarea: {
        minHeight: 150,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        padding: spacing.md,
        color: colors.text,
        backgroundColor: colors.background,
    },

    chordButton: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        borderWidth: 1,
        borderColor: colors.primary,
        borderRadius: radius.full,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
    },
    chordButtonText: {
        color: colors.primary,
        fontFamily: 'SpaceGroteskBold',
    },
})