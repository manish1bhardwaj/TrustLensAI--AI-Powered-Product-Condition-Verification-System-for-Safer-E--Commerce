import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, tokens } from '../lib/api'

const AuthContext = createContext(null)

export function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
    return ctx
}

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(Boolean(tokens.access))

    const loadProfile = useCallback(async () => {
        const me = await api('/auth/me')
        setUser(me)
        return me
    }, [])

    // Validate a stored session on startup instead of trusting cached user data.
    useEffect(() => {
        if (!tokens.access) return
        loadProfile()
            .catch(() => tokens.clear())
            .finally(() => setLoading(false))
    }, [loadProfile])

    useEffect(() => {
        const onExpired = () => setUser(null)
        window.addEventListener('auth:expired', onExpired)
        return () => window.removeEventListener('auth:expired', onExpired)
    }, [])

    const login = useCallback(
        async (email, password) => {
            tokens.set(await api('/auth/login', { method: 'POST', body: { email, password }, auth: false }))
            return loadProfile()
        },
        [loadProfile],
    )

    const signup = useCallback(
        async (name, email, password) => {
            tokens.set(await api('/auth/signup', { method: 'POST', body: { name, email, password }, auth: false }))
            return loadProfile()
        },
        [loadProfile],
    )

    const logout = useCallback(() => {
        tokens.clear()
        setUser(null)
    }, [])

    const value = useMemo(() => ({ user, loading, login, signup, logout }), [user, loading, login, signup, logout])
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
