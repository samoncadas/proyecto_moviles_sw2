import { createContext, useContext, useState, useEffect } from 'react'
import { getStoredUser, getStoredToken} from '../services/auth'
import { onSessionExpired } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [token, setToken] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => onSessionExpired(expiredToken => {
        if (token === expiredToken) singOut()
    }), [token])

    useEffect(() => {
        loadStoredAuth()
    }, [])

    const loadStoredAuth = async () => {
        try{
            const storedUser = await getStoredUser()
            const storedToken = await getStoredToken()

            if(storedUser && storedToken){
                setUser(storedUser)
                setToken(storedToken)
            }
        } catch (error) {
            console.error('Error cargando auth: ', error)
        } finally {
            setLoading(false)
        }
    }

    const singIn = (userData, tokenData) => {
        setUser(userData)
        setToken(tokenData)
    }

    const singOut = () => {
        setUser(null)
        setToken(null)
    }

    return(
        <AuthContext.Provider value={{user, token, loading, singIn, singOut}}>
            {children}
        </AuthContext.Provider>
    )
}

export const useAuth = () => useContext(AuthContext)
