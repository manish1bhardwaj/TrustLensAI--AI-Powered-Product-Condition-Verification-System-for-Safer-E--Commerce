// Small fetch-based API client: JSON + multipart, bearer tokens, one transparent token
// refresh on 401, and errors normalized to ApiError({ message, status, code }).

const BASE = `${(import.meta.env.VITE_API_URL || '').replace(/\/$/, '')}/api/v1`
const ACCESS = 'tl_access'
const REFRESH = 'tl_refresh'

export class ApiError extends Error {
    constructor(message, { status = 0, code = 'error', details } = {}) {
        super(message)
        this.status = status
        this.code = code
        this.details = details
    }
}

const safeStorage = {
    get: (k) => {
        try {
            return localStorage.getItem(k)
        } catch {
            return null
        }
    },
    set: (k, v) => {
        try {
            localStorage.setItem(k, v)
        } catch {
            /* storage unavailable (private mode); session lasts for this tab only */
        }
    },
    remove: (k) => {
        try {
            localStorage.removeItem(k)
        } catch {
            /* ignore */
        }
    },
}

export const tokens = {
    get access() {
        return safeStorage.get(ACCESS)
    },
    get refresh() {
        return safeStorage.get(REFRESH)
    },
    set({ access_token, refresh_token }) {
        safeStorage.set(ACCESS, access_token)
        if (refresh_token) safeStorage.set(REFRESH, refresh_token)
    },
    clear() {
        safeStorage.remove(ACCESS)
        safeStorage.remove(REFRESH)
    },
}

let refreshInFlight = null

function refreshTokens() {
    if (!refreshInFlight) {
        refreshInFlight = fetch(`${BASE}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refresh_token: tokens.refresh }),
        })
            .then(async (res) => {
                if (!res.ok) throw new ApiError('Session expired', { status: 401 })
                tokens.set(await res.json())
            })
            .finally(() => {
                refreshInFlight = null
            })
    }
    return refreshInFlight
}

export async function api(path, options = {}, canRetry = true) {
    const { method = 'GET', body, form, auth = true, signal } = options
    const headers = {}
    if (auth && tokens.access) headers.Authorization = `Bearer ${tokens.access}`
    let payload
    if (form) payload = form
    else if (body !== undefined) {
        headers['Content-Type'] = 'application/json'
        payload = JSON.stringify(body)
    }

    let res
    try {
        res = await fetch(`${BASE}${path}`, { method, headers, body: payload, signal })
    } catch (err) {
        if (err.name === 'AbortError') throw err
        throw new ApiError('Cannot reach the server. Check your connection and try again.')
    }

    if (res.status === 401 && auth && canRetry && tokens.refresh) {
        try {
            await refreshTokens()
        } catch {
            tokens.clear()
            window.dispatchEvent(new Event('auth:expired'))
            throw new ApiError('Your session has expired. Please log in again.', { status: 401 })
        }
        return api(path, options, false)
    }

    if (res.status === 204) return null
    const data = await res.json().catch(() => null)
    if (!res.ok) {
        if (res.status === 401 && auth) {
            tokens.clear()
            window.dispatchEvent(new Event('auth:expired'))
        }
        const e = data?.error
        throw new ApiError(e?.message || `Request failed (${res.status})`, {
            status: res.status,
            code: e?.code,
            details: e?.details,
        })
    }
    return data
}
