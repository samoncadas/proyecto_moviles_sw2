const authenticate = async(req, res, next) => {
    const authHeader = req.headers['authorization']

    if (!authHeader){
        return res.status(401).json({success: false, message: 'Token requerido'})
    }

    if(authHeader !== process.env.SERVICE_TOKEN){
        return res.status(401).json({
            succes: false, message: 'Token invalido'
        })
    }
    next()

}

module.exports = authenticate