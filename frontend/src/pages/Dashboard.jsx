import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, ScanSearch } from 'lucide-react'
import toast from 'react-hot-toast'
import { AuthBadge, GradeBadge } from '../components/Badges'
import Spinner from '../components/Spinner'
import TrustCard from '../components/TrustCard'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { formatDate, inr } from '../lib/format'

const PAGE = 12

export default function Dashboard() {
    const { user } = useAuth()
    const [items, setItems] = useState([])
    const [total, setTotal] = useState(0)
    const [trust, setTrust] = useState(null)
    const [loading, setLoading] = useState(true)
    const [loadingMore, setLoadingMore] = useState(false)

    const loadPage = useCallback(async (offset) => {
        const page = await api(`/reports?limit=${PAGE}&offset=${offset}`)
        setItems((prev) => (offset === 0 ? page.items : [...prev, ...page.items]))
        setTotal(page.total)
    }, [])

    useEffect(() => {
        Promise.all([loadPage(0), api('/sellers/me/trust').then(setTrust)])
            .catch((err) => toast.error(err.message))
            .finally(() => setLoading(false))
    }, [loadPage])

    const loadMore = async () => {
        setLoadingMore(true)
        try {
            await loadPage(items.length)
        } catch (err) {
            toast.error(err.message)
        } finally {
            setLoadingMore(false)
        }
    }

    if (loading) return <Spinner className="py-24" />

    return (
        <div className="container-page py-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Hi {user.name.split(' ')[0]}</h1>
                    <p className="text-sm text-slate-500">
                        {total} inspection{total === 1 ? '' : 's'}
                    </p>
                </div>
                <Link to="/inspections/new" className="btn-primary">
                    <Plus className="h-4 w-4" aria-hidden /> New inspection
                </Link>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2">
                    {items.length === 0 ? (
                        <div className="card flex flex-col items-center px-6 py-16 text-center">
                            <ScanSearch className="h-10 w-10 text-brand-700" aria-hidden />
                            <h2 className="mt-4 font-semibold text-slate-900">No inspections yet</h2>
                            <p className="mt-1 max-w-sm text-sm text-slate-600">
                                Upload photos of a device to get its condition grade, a fair price and a shareable verified report.
                            </p>
                            <Link to="/inspections/new" className="btn-primary mt-6">
                                Inspect your first device
                            </Link>
                        </div>
                    ) : (
                        <ul className="space-y-3">
                            {items.map((r) => (
                                <li key={r.id}>
                                    <Link to={`/reports/${r.id}`} className="card flex items-center gap-4 p-3 transition-shadow hover:shadow-md">
                                        <div className="h-16 w-16 flex-none overflow-hidden rounded-lg bg-slate-100">
                                            {r.thumbnail && <img src={r.thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-semibold text-slate-900">{r.device_name}</p>
                                            <div className="mt-1 flex flex-wrap items-center gap-2">
                                                <GradeBadge grade={r.grade} label={r.grade_label} />
                                                <AuthBadge status={r.authenticity_status} />
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-semibold text-slate-900">{inr(r.recommended_price)}</p>
                                            <p className="text-xs text-slate-500">{formatDate(r.created_at)}</p>
                                        </div>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                    {items.length < total && (
                        <button type="button" onClick={loadMore} className="btn-secondary mt-4 w-full" disabled={loadingMore}>
                            {loadingMore ? 'Loading…' : 'Load more'}
                        </button>
                    )}
                </div>
                <aside>
                    <TrustCard trust={trust} title="Your seller trust score" />
                </aside>
            </div>
        </div>
    )
}
