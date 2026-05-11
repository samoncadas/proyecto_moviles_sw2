const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

function getNoteIndex(note) {
    let idx = NOTES.indexOf(note)
    if (idx === -1) idx = NOTES_FLAT.indexOf(note)
    return idx
}

function transposeChord(chord, semitones) {
    const chordRegex = /^([A-G][b#]?)(m|maj|min|dim|aug|sus[24]?|add\d+|M)?(\d+|M)?(\d+)?(.*)$/
    const match = chord.match(chordRegex)
    if (!match) return chord
    const root = match[1]
    const suffix = match[2] || ''
    const extra = (match[3] || '') + (match[4] || '')
    const idx = getNoteIndex(root)
    if (idx === -1) return chord
    const newIdx = (idx + semitones + 12) % 12
    const newRoot = semitones >= 0 ? NOTES[newIdx] : NOTES_FLAT[newIdx]
    return newRoot + suffix + extra
}

function transposeLyrics(lyrics, semitones) {
    return lyrics.replace(/\[([^\]]+)\]/g, (match, chord) => {
        return `[${transposeChord(chord, semitones)}]`
    })
}

function getSemitones(fromTone, toTone) {
    const fromIdx = getNoteIndex(fromTone)
    const toIdx = getNoteIndex(toTone)
    if (fromIdx === -1 || toIdx === -1) return null
    return (toIdx - fromIdx + 12) % 12
}

module.exports = { NOTES, NOTES_FLAT, getNoteIndex, transposeChord, transposeLyrics, getSemitones }
