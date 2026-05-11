const express = require('express')
const router =express.Router()
const authenticate = require('../middleware/auth')
const {getDatabase} = require('firebase-admin/database')
const { NOTES, transposeChord, transposeLyrics, getSemitones } = require('../utils/transpose')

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