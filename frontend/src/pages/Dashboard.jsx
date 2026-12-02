import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, ChevronRight, Fingerprint, Layers, ScanSearch, Sparkles, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'
import { AuthBadge, GradeBadge } from '../components/Badges'
import Spinner from '../components/Spinner'
import TrustCard from '../components/TrustCard'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { formatDate, inr } from '../lib/format'

const PAGE = 12

function greeting() {
    const h = new Date().getHours()
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function Stat({ Icon, label, value, sub }) {
    return (
        <div className="card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                <Icon className="h-3.5 w-3.5 text-brand-300" aria-hidden /> {label}
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">{value}</p>
            {sub && <p className="mt-0.5 text-xs text-zinc-500">{sub}</p>}
        </div>
    )
}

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

    const verified = items.filter((r) => r.authenticity_status === 'verified').length
    const value = items.reduce((sum, r) => sum + (r.recommended_price || 0), 0)
    const partial = items.length < total ? `Across the ${items.length} loaded below` : null

    return (
        <div className="container-page py-8 lg:py-10">
            <header className="animate-fade-up">
                <p className="eyebrow">{greeting()}</p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">{user.name.split(' ')[0]}'s workspace</h1>
            </header>

            {/* Command panel */}
            <Link
                to="/inspections/new"
                className="group relative mt-6 flex animate-fade-up items-center gap-4 overflow-hidden rounded-2xl border border-brand-400/25 bg-gradient-to-r from-brand-400/[0.10] via-ink-900 to-ink-900 p-4 transition hover:border-brand-400/50 sm:p-5"
            >
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-gradient-to-br from-brand-300 to-cyan-500 text-ink-950 shadow-[0_0_30px_-6px_rgba(45,212,191,0.8)]">
                    <Sparkles className="h-5 w-5" strokeWidth={2.4} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                    <p className="font-semibold text-zinc-50">Start a new agent run</p>
                    <p className="text-sm text-zinc-400">Drop in photos. The agent identifies the device, grades the damage, checks the photos and prices it.</p>
                </div>
                <ArrowRight className="hidden h-5 w-5 flex-none text-brand-300 transition group-hover:translate-x-1 sm:block" aria-hidden />
            </Link>

            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat Icon={Layers} label="Inspections" value={total} sub="All time" />
                <Stat Icon={BadgeCheck} label="Seller trust" value={trust ? trust.score : '—'} sub={trust?.label} />
                <Stat Icon={Fingerprint} label="Photos verified" value={items.length ? `${verified}/${items.length}` : '—'} sub={partial || 'Reports with genuine photos'} />
                <Stat Icon={Wallet} label="Listed value" value={items.length ? inr(value) : '—'} sub={partial || 'Sum of fair prices'} />
            </div>

            <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <section className="min-w-0" aria-labelledby="runs-title">
                    <div className="mb-3 flex items-center justify-between">
                        <h2 id="runs-title" className="section-title">
                            Recent inspections
                        </h2>
                        {total > 0 && <span className="text-xs text-zinc-500">{total} total</span>}
                    </div>

                    {items.length === 0 ? (
                        <div className="card flex flex-col items-center px-6 py-16 text-center">
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-400/10 text-brand-300 ring-1 ring-brand-400/25">
                                <ScanSearch className="h-6 w-6" aria-hidden />
                            </span>
                            <h3 className="mt-4 font-semibold text-zinc-50">No inspections yet</h3>
                            <p className="mt-1 max-w-sm text-sm text-zinc-400">
                                Upload photos of a device to get its condition grade, a fair price and a shareable verified report.
                            </p>
                            <Link to="/inspections/new" className="btn-primary mt-6">
                                Inspect your first device
                            </Link>
                        </div>
                    ) : (
                        <ul className="card divide-y divide-white/[0.06] overflow-hidden">
                            {items.map((r) => (
                                <li key={r.id}>
                                    <Link to={`/reports/${r.id}`} className="group flex items-center gap-4 p-3 transition-colors hover:bg-white/[0.03] sm:p-4">
                                        <div className="h-14 w-14 flex-none overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.06]">
                                            {r.thumbnail && <img src={r.thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" decoding="async" />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium text-zinc-100">{r.device_name}</p>
                                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                                <GradeBadge grade={r.grade} label={r.grade_label} />
                                                <AuthBadge status={r.authenticity_status} />
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-semibold tabular-nums text-zinc-50">{inr(r.recommended_price)}</p>
                                            <p className="text-xs text-zinc-500">{formatDate(r.created_at)}</p>
                                        </div>
                                        <ChevronRight className="hidden h-4 w-4 flex-none text-zinc-600 transition group-hover:text-zinc-300 sm:block" aria-hidden />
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
                </section>
                <aside className="min-w-0">
                    <TrustCard trust={trust} title="Your seller trust score" />
                </aside>
            </div>
        </div>
    )
}
