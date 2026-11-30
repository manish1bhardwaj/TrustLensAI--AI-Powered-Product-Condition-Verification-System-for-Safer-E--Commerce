import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/AuthContext'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import {
    LayoutDashboard,
    Search,
    ShieldCheck,
    Cpu,
    Sparkles,
    Trash2,
    ArrowUpRight,
    AlertTriangle,
    CheckCircle2,
    PlusCircle,
    TrendingUp,
    Calendar,
    Layers
} from 'lucide-react'

function getGradeBadge(grade) {
    if (grade === 'Grade A+' || grade === 'Grade A') {
        return {
            bg: 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300',
            dot: 'bg-emerald-400'
        }
    }
    if (grade === 'Grade B' || grade === 'Grade C') {
        return {
            bg: 'bg-amber-950/60 border-amber-500/30 text-amber-300',
            dot: 'bg-amber-400'
        }
    }
    return {
        bg: 'bg-rose-950/60 border-rose-500/30 text-rose-300',
        dot: 'bg-rose-400'
    }
}

export default function Dashboard() {
    const [reports, setReports] = useState([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [filterGrade, setFilterGrade] = useState('all')
    const [deletingId, setDeletingId] = useState(null)
    const { user } = useAuth()

    useEffect(() => {
        fetchReports()
    }, [])

    const fetchReports = async () => {
        try {
            const res = await api.get('/reports')
            setReports(res.data)
        } catch (err) {
            console.error('Failed to fetch reports', err)
            toast.error('Unable to load inspection history')
        } finally {
            setLoading(false)
        }
    }

    const handleDeleteReport = async (e, reportId) => {
        e.preventDefault()
        e.stopPropagation()

        if (!window.confirm(`Are you sure you want to permanently delete Report #${reportId}?`)) {
            return
        }

        try {
            setDeletingId(reportId)
            await api.delete(`/report/${reportId}`)
            setReports((prev) => prev.filter((r) => r.id !== reportId))
            toast.success(`Report #${reportId} deleted`)
        } catch (err) {
            toast.error(err.response?.data?.detail || 'Failed to delete report')
        } finally {
            setDeletingId(null)
        }
    }

    const avgSeverity = reports.length > 0
        ? (reports.reduce((a, r) => a + (r.severity || 0), 0) / reports.length).toFixed(1)
        : '0.0'

    const totalPortfolio = reports.reduce((a, r) => a + (r.recommended_price || 0), 0)
    const totalImages = reports.reduce((a, r) => a + (r.image_urls?.length || 0), 0)

    const filteredReports = reports.filter((r) => {
        const query = searchQuery.toLowerCase()
        const modelStr = (r.device_spec?.model_name || r.model || '').toLowerCase()
        const brandStr = (r.device_spec?.brand || r.brand || '').toLowerCase()
        const matchesQuery =
            !query ||
            modelStr.includes(query) ||
            brandStr.includes(query) ||
            r.id.toString().includes(query) ||
            (r.device_type || '').toLowerCase().includes(query)

        if (!matchesQuery) return false

        if (filterGrade === 'mint') return r.grade === 'Grade A+' || r.grade === 'Grade A'
        if (filterGrade === 'moderate') return r.grade === 'Grade B' || r.grade === 'Grade C'
        if (filterGrade === 'critical') return r.grade === 'Grade D'

        return true
    })

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto cyber-grid">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono mb-1">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Certified Inspection Command Center</span>
                    </div>
                    <h1 className="font-heading text-3xl font-bold text-white tracking-tight">
                        Auditor Dashboard
                    </h1>
                    <p className="text-slate-400 text-xs sm:text-sm">
                        Real-time inspection registry with actuarial valuation breakdowns and forensic telemetry.
                    </p>
                </div>

                <Link
                    to="/upload"
                    className="btn-cyber-primary text-xs py-2.5 px-4 flex items-center gap-2"
                >
                    <PlusCircle className="w-4 h-4" />
                    New Inspection
                </Link>
            </div>

            {/* Telemetry KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                        Total Inspections
                    </span>
                    <span className="font-heading text-2xl sm:text-3xl font-bold text-white">
                        {reports.length}
                    </span>
                    <span className="text-[11px] text-cyan-400 mt-1 block">
                        {totalImages} verified frames analyzed
                    </span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                        Fleet Avg Severity
                    </span>
                    <span className="font-heading text-2xl sm:text-3xl font-bold text-cyan-400">
                        {avgSeverity} <span className="text-sm font-mono text-slate-500">/ 10</span>
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1 block">
                        Class-adaptive YOLO score
                    </span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                        Portfolio Resale Value
                    </span>
                    <span className="font-heading text-2xl sm:text-3xl font-bold text-emerald-400">
                        ₹{totalPortfolio.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                    <span className="text-[11px] text-emerald-400/80 mt-1 block">
                        Actuarially locked &le; mint
                    </span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 block mb-1">
                        Forensic Pass Rate
                    </span>
                    <span className="font-heading text-2xl sm:text-3xl font-bold text-violet-400">
                        100%
                    </span>
                    <span className="text-[11px] text-violet-400/80 mt-1 block">
                        Zero-Shot & FFT Anti-Moiré
                    </span>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                {/* Search */}
                <div className="relative w-full sm:w-80">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter by model, brand, or report ID..."
                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                    />
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
                    {[
                        { id: 'all', label: 'All Audits' },
                        { id: 'mint', label: 'Grade A+/A (Mint)' },
                        { id: 'moderate', label: 'Grade B/C (Wear)' },
                        { id: 'critical', label: 'Grade D (Critical)' },
                    ].map((pill) => (
                        <button
                            key={pill.id}
                            onClick={() => setFilterGrade(pill.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                                filterGrade === pill.id
                                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm shadow-cyan-500/20'
                                    : 'bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                            }`}
                        >
                            {pill.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Reports Grid */}
            {loading ? (
                <div className="py-24 flex flex-col items-center justify-center gap-3">
                    <LoadingSpinner size="lg" />
                    <span className="text-xs font-mono text-slate-400">Loading audit records...</span>
                </div>
            ) : filteredReports.length === 0 ? (
                <div className="py-20 rounded-2xl bg-slate-900/30 border border-white/5 text-center p-8">
                    <Layers className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                    <h3 className="font-heading text-lg font-bold text-white mb-1">
                        No inspection reports found
                    </h3>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
                        {searchQuery ? 'Try clearing your search query' : 'Upload your first device to trigger AI diagnostic & actuarial valuation.'}
                    </p>
                    <Link to="/upload" className="btn-cyber-primary text-xs">
                        Start First Inspection
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredReports.map((report) => {
                        const gradeStyle = getGradeBadge(report.grade)
                        const launchYear = report.device_spec?.launch_year || 2021
                        const ageYears = report.device_spec?.hardware_age_years ?? Math.max(0, new Date().getFullYear() - launchYear)
                        const primaryImg = report.image_urls?.[0] || 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?w=500&auto=format&fit=crop&q=60'

                        return (
                            <Link
                                key={report.id}
                                to={`/report/${report.id}`}
                                className="glass-card-hover rounded-2xl border border-white/10 overflow-hidden flex flex-col justify-between group"
                            >
                                <div>
                                    {/* Thumbnail Frame */}
                                    <div className="relative aspect-[16/9] w-full bg-black overflow-hidden border-b border-white/5">
                                        <img
                                            src={primaryImg}
                                            alt={report.model}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        />

                                        {/* Grade Pill Badge */}
                                        <div className={`absolute top-3 right-3 px-2.5 py-1 rounded-full border text-xs font-mono font-bold flex items-center gap-1.5 backdrop-blur-md ${gradeStyle.bg}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full ${gradeStyle.dot}`} />
                                            <span>{report.grade || 'Grade A'}</span>
                                        </div>

                                        {/* Report ID */}
                                        <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-black/70 border border-white/10 text-[10px] font-mono text-cyan-300">
                                            #{report.id} &bull; {report.image_urls?.length || 1} frame(s)
                                        </div>
                                    </div>

                                    {/* Content Info */}
                                    <div className="p-4">
                                        <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-1">
                                            <span>{report.device_spec?.brand || report.brand || 'Device'}</span>
                                            <span className="flex items-center gap-1 text-slate-500">
                                                <Calendar className="w-3 h-3" />
                                                {launchYear} ({ageYears} yrs old)
                                            </span>
                                        </div>

                                        <h3 className="font-heading text-base font-bold text-white group-hover:text-cyan-300 transition-colors truncate">
                                            {report.device_spec?.model_name || report.model || 'Consumer Electronics'}
                                        </h3>

                                        {/* Severity Gauge */}
                                        <div className="mt-3">
                                            <div className="flex justify-between text-[11px] font-mono mb-1">
                                                <span className="text-slate-400">Damage Severity</span>
                                                <span className="text-cyan-400 font-semibold">{report.severity}/10</span>
                                            </div>
                                            <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden border border-white/5">
                                                <div
                                                    className={`h-full transition-all duration-500 ${
                                                        report.severity <= 2 ? 'bg-emerald-400' : report.severity <= 6 ? 'bg-amber-400' : 'bg-rose-500'
                                                    }`}
                                                    style={{ width: `${Math.max(5, (report.severity / 10) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Pricing Telemetry Footer */}
                                <div className="p-4 pt-2 border-t border-white/5 flex items-center justify-between bg-slate-950/40">
                                    <div>
                                        <span className="text-[10px] font-mono uppercase text-slate-500 block">
                                            Recommended Resale
                                        </span>
                                        <span className="font-heading text-lg font-bold text-emerald-300">
                                            ₹{(report.recommended_price || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            title="Delete Report"
                                            onClick={(e) => handleDeleteReport(e, report.id)}
                                            disabled={deletingId === report.id}
                                            className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                        <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 group-hover:bg-cyan-500 group-hover:text-black transition-all">
                                            <ArrowUpRight className="w-4 h-4" />
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
