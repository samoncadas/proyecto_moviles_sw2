import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { AppState } from 'react-native'
import { getInvitations, resolveInvitation } from '../services/groups'

const InvitationContext = createContext(null)
export const useInvitations = () => useContext(InvitationContext)

export function InvitationProvider({ enabled, children }) {
    const [items, setItems] = useState([])
    const [error, setError] = useState(false)
    const version = useRef(0)
    const refresh = useCallback(async () => {
        if (!enabled) return
        const request = ++version.current
        try {
            const { data } = await getInvitations()
            if (request === version.current) {
                setItems(data.invitations)
                setError(false)
            }
        } catch {
            if (request === version.current) setError(true)
        }
    }, [enabled])
    useEffect(() => {
        if (!enabled) return
        refresh()
        const timer = setInterval(() => { if (AppState.currentState === 'active') refresh() }, 60000)
        const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh() })
        return () => { version.current++; clearInterval(timer); subscription.remove() }
    }, [enabled, refresh])
    async function respond(invite, action) {
        try {
            await resolveInvitation(invite.group_id, invite.id, action)
            version.current++
            setItems(previous => previous.filter(i => i.id !== invite.id))
        } finally { refresh() }
    }
    return <InvitationContext.Provider value={{ items, error, refresh, respond }}>{children}</InvitationContext.Provider>
}
