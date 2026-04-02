const axios = require('axios')

const authenticate = async(req, res, next) => {
    const authHeader = req.headers['authorization']

    if (!authHeader){
        return res.status(401).json({success: false, message: 'Token requerido'})
    }

    try{
        const response = await axios.get(`${process.env.AUTH_SERVICE_URL}/api/auth/me`, {
            headers: {Authorization: token}
        })

        if (response.data.success){
            req.user = response.data.user
            next()
        } else{
            return res.status(401).json({success: false, message: 'token inválido'})
        }
    } catch(error){
        return res.status(401).json({success: false, message: 'No autorizado'})
    }
}

module.exports = authenticate