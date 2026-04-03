const express = require('express')
const router =express.Router()
const authenticate = require('../middleware/auth')
const {getDatabase} = require('firebase-admin/database')

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const NOTES_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

function getNoteIndex(note){
    let idx = NOTES.indexOf(note)
    if(idx === -1) idx = NOTES_FLAT.indexOf(note)
    return idx
}

function transposeChord(chord, semitones){
    const chordRegex = /^([A-G][b#]?)(m|maj|min|dim|aug|sus[24]?|add\d+|M)?(\d+|M)?(\d+)?(.*)$/;
    const match = chord.match(chordRegex)

    if(!match) return chord;

    const root = match[1]
    const suffix = match[2] || ''
    const extra = (match[3] || '') + (match[4] || '')
    const idx = getNoteIndex(root)
    if (idx === -1) return chord

    const newIdx = (idx + semitones + 12) % 12
    const newRoot = semitones >= 0 ? NOTES[newIdx] : NOTES_FLAT[newIdx]
    return newRoot + suffix + extra
}

function transposeLyrics(lyrics, semitones){
    return lyrics.replace(/\[([^\]]+)\]/g, (match, chord) =>{
        return `[${transposeChord(chord, semitones)}]`
    })
}


function getSemitones(fromTone, toTone){
    const fromIdx = getNoteIndex(fromTone)
    const toIdx = getNoteIndex(toTone)
    
    if(fromIdx === -1 || toIdx === -1) return null
    return (toIdx - fromIdx +12) % 12
}

router.post('/transpose', authenticate, async (req, res) =>{
    try{
        const {id_song, lyric, tone_origin, tone_destiny} = req.body

        const errors = {}
        if(!lyric) errors.lyric = 'La letra es requerida'
        if(!tone_origin) errors.tone_origin = 'El tono de origen es requerid'
        if(!tone_destiny) errors.tone_destiny = 'El tono de destino es requerido'

        if(Object.keys(errors).length){
            return res.status(422).json({success: false, errors})
        }

        const semitones = getSemitones(tone_origin, tone_destiny)

        if(semitones === null){
            return res.status(422).json({success: false, message: 'Tonalidad invalida'})
        }
        const letraTranspuesta = transposeLyrics(lyric, semitones)

        if(id_song){
            const db = getDatabase()
            const ref = db.ref(`transpose_history/${req.query.user_id}`)
            await ref.push({
                id_song,
                tone_origin,
                tone_destiny,
                created_at: new Date().toISOString()
            })
        }

        return res.json({
            success: true,
            letra_transpuesta: letraTranspuesta,
            tone_origin,
            tone_destiny,
            semitones: semitones
        })
    }catch(error){
        return res.status(500).json({success: false, message: 'Error al transponer', error: error.message})
    }
})

router.get('/history', authenticate, async(req, res) =>{
    try{
        const db = getDatabase()
        const ref = db.ref(`transpose_history/${req.query.user_id}`)
        const snapshot = await ref.orderByChild('created_at').limitToLast(20).once('value')

        const history=[]

        snapshot.forEach(child => {
            history.unshift({
                id: child.key,
                ...child.val()
            })
        })

        return res.json({success:true, history})
    }catch(error){
        return res.status(500).json({success: false, message: 'Error al obtener historial', error: error.message})
    }
})

router.get('/notes', (req, res) =>{
    return res.json({success: true, notes: NOTES})
})

module.exports = router