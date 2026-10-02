const SHARP_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

export const NOTES = SHARP_NOTES

function noteIndex(note) {
    let index = SHARP_NOTES.indexOf(note)
    if (index === -1) index = FLAT_NOTES.indexOf(note)
    return index
}

export function getSemitones(fromTone, toTone) {
    const from = noteIndex(fromTone)
    const to = noteIndex(toTone)

    if (from === -1 || to === -1) return null
    return (to - from + 12) % 12
}

export function transposeChord(chord, semitones, preferFlats = false) {
    const notes = preferFlats ? FLAT_NOTES : SHARP_NOTES

    return chord.split('/').map((part) => {
        const match = part.match(/^([A-G](?:#|b)?)(.*)$/)
        if (!match) return part

        const index = noteIndex(match[1])
        if (index === -1) return part

        const nextIndex = (index + semitones + 12) % 12
        return `${notes[nextIndex]}${match[2]}`
    }).join('/')
}

export function transposeLyrics(lyrics, semitones, preferFlats = false) {
    return lyrics.replace(/\[([^\]]+)\]/g, (match, chord) =>
        `[${transposeChord(chord, semitones, preferFlats)}]`
    )
}