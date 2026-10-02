const mongoose = require('mongoose')

const songItemSchema = new mongoose.Schema({
    id_song: {type: Number, required: true},
    order: {type: Number, required: true},
},{_id: false})

const collectionSchema = new mongoose.Schema({
    name: {type: String, required: true, trim: true},
    id_user: {type: Number, required: true},
    id_group: {type: Number, default: null},
    songs: {type: [songItemSchema], default: []},
    client_id:{
        type: String,
        default: null
    }
}, {timestamps: true})

collectionSchema.index(
    { id_user: 1, client_id: 1 },
    {
        unique: true,
        partialFilterExpression: {
            client_id: { $type: 'string' }
        }
    }
)

module.exports = mongoose.model('Collection', collectionSchema)