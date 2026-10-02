import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useRef,
    useState
} from 'react'

const OfflineSyncContext = createContext(null)

export function OfflineSyncProvider({children}){
    const [status, setStatus] = useState({
        pendingCount: 0,
        isSyncing: false,
        hasError: false,
        isConnected: true,
    })

    const syncFunction = useRef(null)

    const registerSync = useCallback((sync) => {
        syncFunction.current = sync

        return () => {
            if(syncFunction.current === sync) {
                syncFunction.current = null
            }
        }
    }, [])

    const updateStatus = useCallback((changes) => {
        setStatus((current) => ({ ...current, ...changes }))
    }, [])

    const retrySync = useCallback(() => {
        return syncFunction.current?.()
    }, [])

    const value = useMemo(
        () => ({ ...status, updateStatus, registerSync, retrySync }),
        [status, updateStatus, registerSync, retrySync]
    )

    return(
        <OfflineSyncContext.Provider value={value}>
            {children}
        </OfflineSyncContext.Provider>
    )
}

export function useOfflineSync() {
    const context = useContext(OfflineSyncContext)

    if(!context){
        throw new Error(
            'useOfflineSync debe usarse dentro de OfflineSynPorvider'
        )
    }

    return context
}