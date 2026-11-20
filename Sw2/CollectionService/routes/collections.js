const express = require('express')
const router = express.Router()
const Collection = require('../models/Collection')
const authenticate = require('../middleware/auth')

router.get('/', authenticate, async(req, res) => {
    try{
        const{ type } = req.query
        let filter = {}

        if (type === 'personal'){
            filter = {id_user: req.query.user_id, id_group: null}
        } else if(type === 'group'){
            filter = {id_user: req.query.user_id, id_group : {$ne: null}}
        } else{
            filter = {id_user: req.query.user_id}
        }

        const collections = await Collection.find(filter).select('-songs')
        return res.json({success: true, collections})
    } catch(error){
        console.error("ERROR GET COLLECTIONS:", error)
    return res.status(500).json({
        success: false,
        message: 'Error al obtener las colecciones',
    })
    }
})

router.get('/group/:groupId', authenticate, async(req, res) => {
    try {
        const groupId = parseInt(req.params.groupId)
        const collections = await Collection.find({ id_group: groupId }).select('-songs')
        return res.json({ success: true, collections })
    } catch(error) {
        return res.status(500).json({ success: false, message: 'Error al obtener las colecciones del grupo' })
    }
})

router.get('/internal/moderation/group/:groupId', authenticate, async (req, res) => {
    try {
        const collections = await Collection.find({ id_group: Number(req.params.groupId) })
            .select('name id_group songs').sort({ _id: 1 }).lean()
        return res.json({ collections })
    } catch {
        return res.sendStatus(503)
    }
})

router.get('/internal/moderation/:id', authenticate, async (req, res) => {
    try {
        const collection = await Collection.findById(req.params.id).select('name id_group songs').lean()
        return collection ? res.json({ collection }) : res.sendStatus(404)
    } catch {
        return res.sendStatus(503)
    }
})

router.delete('/internal/personal/:userId', authenticate, async (req, res) => {
    const userId = Number(req.params.userId)
    if (!Number.isSafeInteger(userId) || userId <= 0) return res.sendStatus(422)
    try {
        const result = await Collection.deleteMany({ id_user: userId, id_group: null })
        return res.json({ success: true, deleted: result.deletedCount })
    } catch {
        return res.status(500).json({ message: 'Error al eliminar las colecciones privadas' })
    }
})

router.post('/internal/anonymize-group-creators/:userId', authenticate, async (req, res) => {
    const userId = Number(req.params.userId)

    if (!Number.isSafeInteger(userId) || userId <= 0) {
        return res.status(422).json({
            success: false,
            message: 'El usuario no es válido',
        })
    }

    try {
        const result = await Collection.updateMany(
            { id_user: userId, id_group: { $ne: null } },
            { $set: { id_user: null } }
        )

        return res.json({
            success: true,
            anonymized: result.modifiedCount,
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'No se pudieron actualizar las colecciones de grupo',
        })
    }
})

router.get('/:id', authenticate, async(req,res) =>{
    try{
        const collection = await Collection.findById(req.params.id)
        if (!collection){
            return res.status(404).json({success: false, message: 'Coleccion no encontrada'})
        }
        const userId = Number(req.query.user_id)
        // Group collections are accessible by any authenticated group member
        if(collection.id_user !== userId && collection.id_group === null){
            return res.status(403).json({success: false, message: 'No tienes acceso a esta coleccion'})
        }

        const sorted = collection.toObject()
        sorted.songs.sort((a,b) => a.order - b.order)
        
        return res.json({success: true, collection: sorted})
    } catch(error){
        return res.status(500).json({success: false, message: 'Error al obtener la coleccion', error: error.message})
    }
})

router.post('/', authenticate, async (req, res) => {
    try{
        const { name, id_group, client_id } = req.body

        if (!name || !name.trim()){
            return res.status(422).json({success: false, errors: {name: 'El nombre es requerido para crear la coleccion'}})
        }

        if(client_id){
            const existing = await Collection.findOne({
                id_user: req.body.user_id,
                client_id
            })

            if(existing){
                return res.json({
                    success: true,
                    collection: {
                        id: existing._id,
                        name: existing.name
                    }
                })
            }
        }


        const collection = await Collection.create({
            name: name.trim(),
            id_user: req.body.user_id,
            id_group: id_group || null,
            client_id: client_id || null
        })

        return res.status(201).json({
            success: true,
            message: 'Coleccion creada correctamente',
            collection: {id: collection._id, name: collection.name}
        })
    } catch(error){
        return res.status(500).json({success: false, message: 'Error al crear la coleccion', error: error.message})
    }
})

router.put('/:id', authenticate, async (req, res) => {
    try{
        const collection = await Collection.findById(req.params.id)
        if(!collection){
            return res.status(404).json({success: false, message: 'Coleccion no encontrada'})
        }

        const userId = Number(req.body.user_id)

        if (collection.id_user !== userId){
            return res.status(403).json({success: false, message: 'No tienes permiso para editar esta coleccion'})
        }

        const {name, id_group} = req.body
        if(name) collection.name = name.trim();
        if(id_group !== undefined) collection.id_group = id_group === null ? null : Number(id_group)
        await collection.save()

        return res.json({success: true, message: 'Coleccion actualizada correctamente'})
    } catch(error){
        return res.status(500).json({success: false, message: 'Error al actualizar la coleccion', error: error.message})
    }
})

router.delete('/internal/moderation/:id', authenticate, async (req, res) => {
    try{
        const collection = await Collection.findById(req.params.id)

        if(!collection) {
            return res.status(404).json({
                success: false,
                message: 'Colección no encontrada.',
            })
        }

        await collection.deleteOne()

        return res.json({
            success: true,
            message: 'Colección retirada por moderación.'
        })
    } catch (error){
        return res.status(500).json({
            success: false,
            message: 'No se pudo retirar la colección.'
        })
    }
})

router.post('/internal/dissolve/:groupId', authenticate, async (req, res) => {
    const groupId = Number(req.params.groupId)
    if (!Number.isSafeInteger(groupId) || groupId <= 0) return res.sendStatus(422)
    try {
        await Collection.updateMany({ id_group: groupId }, { $set: { id_group: null } })
        return res.json({ success: true })
    } catch {
        return res.sendStatus(503)
    }
})

router.delete('/internal/moderation/group/:groupId', authenticate, async (req, res) => {
    const groupId = Number(req.params.groupId)

    if (!Number.isSafeInteger(groupId) || groupId <= 0) {
        return res.status(422).json({
            success: false,
            message: 'El grupo no es válido.',
        })
    }

    try {
        const result = await Collection.deleteMany({ id_group: groupId })

        return res.json({
            success: true,
            deleted: result.deletedCount,
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'No se pudieron retirar las colecciones del grupo.',
        })
    }
})

router.delete('/internal/delete-user-content/:userId', authenticate, async (req, res) => {
    const userId = Number(req.params.userId)
    const rawGroupIds = req.body.group_ids || []
    const deletePersonal = req.body.delete_personal === true

    if (
        !Number.isSafeInteger(userId) ||
        userId <= 0 ||
        !Array.isArray(rawGroupIds)
    ) {
        return res.status(422).json({
            success: false,
            message: 'Los datos de eliminación no son válidos.',
        })
    }

    const groupIds = rawGroupIds.map(Number)

    if (groupIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
        return res.status(422).json({
            success: false,
            message: 'Hay identificadores de grupo no válidos.',
        })
    }

    const filters = []

    if (deletePersonal) {
        filters.push({ id_user: userId })
    }

    if (groupIds.length > 0) {
        filters.push({ id_group: { $in: groupIds } })
    }

    if (filters.length === 0) {
        return res.json({ success: true, deleted: 0 })
    }

    try {
        const result = await Collection.deleteMany({ $or: filters })

        return res.json({
            success: true,
            deleted: result.deletedCount,
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'No se pudieron borrar las colecciones de la cuenta.',
        })
    }
})

router.delete('/:id', authenticate, async(req, res) => {
    try{
        const collection = await Collection.findById(req.params.id)

        if(!collection){
            return res.status(404).json({success: false, message: 'Coleccion no encontrada'})
        }
        const isOwner = collection.id_user === Number(req.body.user_id)
        const isGroupAdminDelete = req.body.group_admin_delete === true && collection.id_group !== null
        if(!isOwner && !isGroupAdminDelete){
            return res.status(403).json({success: false, message: 'No tienes permiso para eliminar esta coleccion'})
        }

        await collection.deleteOne()
        return res.json({success: true, message: 'Coleccion eliminada correctamente'})
    } catch(error){
        return res.status(500).json({success: false, message: 'Error al eliminar la coleccion'})
    }
})

router.post('/:id/songs', authenticate, async(req, res)=>{
    try{
        const collection = await Collection.findById(req.params.id)
        if (!collection){
            return res.status(404).json({success: false, message: 'Coleccion no encontrada'})
        }
        
        const userId = Number(req.body.user_id)

        const isGroupMember = collection.id_group !== null && req.body.group_member_edit === true

        if(collection.id_user !== userId && !isGroupMember){
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para agregar canciones'
            })
        }

        const {id_song} = req.body
        if(!id_song){
            return res.status(422).json({success: false, errors: {id_song: 'El identificador de la cancion es requerido para agregar a la coleccion'}})
        }

        const already = collection.songs.find(s => s.id_song === id_song)
        if (already){
            return res.status(409).json({success: false, message: 'la cancion ya esta en la coleccion'})
        }

        const order = collection.songs.length + 1
        collection.songs.push({id_song, order})
        await collection.save()

        return res.status(201).json({success: true, message: 'Canciones agregada a la coleccion correctamente'})
    }catch(error){
        return res.status(500).json({success: false, message: 'Error al agregar cancion a la coleccion'})
    }
})

router.delete('/:id/songs/:id_song', authenticate, async(req, res) => {
    try{
        const collection = await Collection.findById(req.params.id)
        if(!collection){
            return res.status(404).json({success: false, message: 'Coleccion no encontrada'})
        }

        const userId = Number(req.body.user_id)

        const isGroupMember = collection.id_group !== null && req.body.group_member_edit === true

        if(collection.id_user !== userId && !isGroupMember){
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para eliminar una canción de esta colección'
            })
        }

        const id_song = parseInt(req.params.id_song)
        collection.songs = collection.songs.filter(s => s.id_song !== id_song)

        collection.songs.forEach((s, i) => s.order = i + 1)
        await collection.save()

        return res.json({success: true, message: 'Cancion eliminada correctamente de la coleccion'})
    }catch(error){
        return res.status(500).json({success: false, message: 'Error al eliminar canción de la coleccion'})
    }
})

router.put('/:id/songs/reorder', authenticate, async (req,res) => {
    try{
        const collection = await Collection.findById(req.params.id)
        if(!collection){
            return res.status(404).json({success: false, message: 'Coleccion no encontrada'})
        }
        
        const isGroupMember = collection.id_group !== null && req.body.group_member_edit === true

        if(collection.id_user !== Number(req.body.user_id) && !isGroupMember){
            return res.status(403).json({
                success: false,
                message: 'No tienes permiso para reordenar canciones'
            })
        }

        const {songs} = req.body
        if(!songs || !Array.isArray(songs)){
            return res.status(422).json({success:false, message: 'Se requiere un array de canciones'})
        }

        collection.songs = songs.map(s => ({id_song: s.id_song, order: s.order}))
        await collection.save()

        return res.json({success: true, message: 'Orden actualizad correctamente'})
    }catch(error){
        return res.status(500).json({success: false, message: 'Error al reordenar'})
    }
})

module.exports = router