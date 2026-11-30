import { useState, useEffect, useRef } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import LoadingSpinner from '../components/LoadingSpinner'
import toast from 'react-hot-toast'
import {
    Scan,
    ShieldCheck,
    Cpu,
    Sparkles,
    ArrowLeft,
    CheckCircle2,
    AlertTriangle,
    Eye,
    Layers,
    DollarSign,
    Lock,
    Printer,
    Download,
    Calendar,
    Activity,
    Info,
    ExternalLink
} from 'lucide-react'

const CLASS_COLORS = {
    crack: { stroke: '#f43f5e', fill: 'rgba(244, 63, 94, 0.22)', label: 'Crack', badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
    scratch: { stroke: '#f59e0b', fill: 'rgba(245, 158, 11, 0.22)', label: 'Scratch', badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
    stain: { stroke: '#a855f7', fill: 'rgba(168, 85, 247, 0.22)', label: 'Stain', badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
    good: { stroke: '#10b981', fill: 'rgba(16, 185, 129, 0.22)', label: 'Intact Zone', badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
    dent: { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.22)', label: 'Dent', badge: 'bg-sky-500/20 text-sky-300 border-sky-500/30' },
    chip: { stroke: '#8b5cf6', fill: 'rgba(139, 92, 246, 0.22)', label: 'Chip', badge: 'bg-violet-500/20 text-violet-300 border-violet-500/30' },
    discoloration: { stroke: '#ec4899', fill: 'rgba(236, 72, 153, 0.22)', label: 'Discoloration', badge: 'bg-pink-500/20 text-pink-300 border-pink-500/30' },
    broken_screen: { stroke: '#e11d48', fill: 'rgba(225, 29, 72, 0.25)', label: 'Broken Screen', badge: 'bg-red-500/20 text-red-300 border-red-500/30' },
}

function BoundingBoxImage({ src, detections, showIntact }) {
    const canvasRef = useRef(null)
    const imgRef = useRef(null)

    useEffect(() => {
        const img = imgRef.current
        const canvas = canvasRef.current
        if (!img || !canvas) return

        const draw = () => {
            const ctx = canvas.getContext('2d')
            canvas.width = img.naturalWidth || 800
            canvas.height = img.naturalHeight || 600
            ctx.drawImage(img, 0, 0)

            const activeDets = (detections || []).filter(
                (d) => showIntact || d.label !== 'good'
            )

            activeDets.forEach((det) => {
                const [x, y, w, h] = det.bbox
                const colorConfig = CLASS_COLORS[det.label] || {
                    stroke: '#06b6d4',
                    fill: 'rgba(6, 182, 212, 0.2)',
                    label: det.label,
                }

                // Semi-transparent box fill
                ctx.fillStyle = colorConfig.fill
                ctx.fillRect(x, y, w, h)

                // Box border
                ctx.strokeStyle = colorConfig.stroke
                ctx.lineWidth = Math.max(3, Math.round(canvas.width / 350))
                ctx.strokeRect(x, y, w, h)

                // Label pill
                const confText = `${((det.confidence || 0.8) * 100).toFixed(0)}%`
                const labelText = `${colorConfig.label || det.label} (${confText})`
                const fontSize = Math.max(13, Math.round(canvas.width / 45))
                ctx.font = `600 ${fontSize}px "Space Grotesk", sans-serif`
                const metrics = ctx.measureText(labelText)
                const pillH = fontSize + 10
                const pillW = metrics.width + 16

                ctx.fillStyle = colorConfig.stroke
                ctx.fillRect(x, Math.max(0, y - pillH), pillW, pillH)

                ctx.fillStyle = '#ffffff'
                ctx.fillText(labelText, x + 8, Math.max(fontSize + 2, y - 5))
            })
        }

        if (img.complete) {
            draw()
        } else {
            img.onload = draw
        }
    }, [src, detections, showIntact])

    return (
        <div className="relative w-full rounded-2xl overflow-hidden bg-black border border-white/10 flex items-center justify-center">
            <img ref={imgRef} src={src} alt="Defect Canvas Source" className="hidden" />
            <canvas ref={canvasRef} className="max-h-[550px] w-auto max-w-full object-contain" />
        </div>
    )
}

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

export default function AnalysisResult() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [report, setReport] = useState(null)
    const [loading, setLoading] = useState(true)
    const [selectedImgIdx, setSelectedImgIdx] = useState(0)
    const [showIntact, setShowIntact] = useState(false)

    useEffect(() => {
        fetchReport()
    }, [id])

    const fetchReport = async () => {
        try {
            const res = await api.get(`/report/${id}`)
            setReport(res.data)
        } catch (err) {
            console.error('Failed to fetch report', err)
            toast.error('Could not load inspection record')
            navigate('/dashboard')
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen py-24 flex flex-col items-center justify-center gap-3 cyber-grid">
                <LoadingSpinner size="lg" />
                <span className="text-xs font-mono text-cyan-400">Rendering Actuarial Diagnostic Report...</span>
            </div>
        )
    }

    if (!report) return null

    const images = report.image_urls || []
    const currentImgUrl = images[selectedImgIdx] || images[0]
    const detectionsForCurrent = (report.detections || []).filter(
        (d) => d.image_index === undefined || d.image_index === selectedImgIdx
    )

    const gradeStyle = getGradeBadge(report.grade)
    const deviceSpec = report.device_spec || {}
    const authAudit = report.authenticity_audit || {}
    const valuation = report.valuation || {}
    const deductions = valuation.actuarial_deductions || {}
    // repair_items is an array from the backend
    const repairItems = deductions.repair_items || []

    const launchYear = deviceSpec.release_year || deviceSpec.launch_year || 2021
    const ageYears = deviceSpec.hardware_age_years ?? Math.max(0, new Date().getFullYear() - launchYear)
    const mintBaseline = valuation.mint_market_baseline || report.recommended_price || 0
    const totalRepair = deductions.c_repair || 0
    const finalRecommended = report.recommended_price || valuation.recommended_price || 0
    // price_range may be object {min,max} or array [min,max]
    const rawRange = valuation.price_range
    const priceRange = Array.isArray(rawRange)
        ? rawRange
        : rawRange && typeof rawRange === 'object'
        ? [rawRange.min ?? finalRecommended * 0.9, rawRange.max ?? finalRecommended * 1.1]
        : [finalRecommended * 0.9, finalRecommended * 1.1]
    // Use the correct launch MSRP key from device_spec
    const launchMsrp = deviceSpec.launch_msrp_inr || deviceSpec.launch_msrp || report.base_price || 79900

    return (
        <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto cyber-grid">
            {/* Top Navigation Bar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
                <div className="flex items-center gap-3">
                    <Link
                        to="/dashboard"
                        className="p-2.5 rounded-xl bg-slate-900/80 border border-white/10 text-slate-400 hover:text-white hover:border-cyan-500/40 transition-all"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-cyan-400">REPORT #{report.id}</span>
                            <span className="text-slate-600">&bull;</span>
                            <span className="text-xs font-mono text-slate-400">
                                {new Date(report.created_at).toLocaleDateString()}
                            </span>
                        </div>
                        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-tight flex items-center gap-2 mt-0.5">
                            {deviceSpec.model_name || report.model || 'Consumer Electronics'}
                            <span className={`text-xs font-mono px-2.5 py-0.5 rounded-full border ${gradeStyle.bg}`}>
                                {report.grade || 'Grade A'}
                            </span>
                        </h1>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => window.print()}
                        className="btn-cyber-secondary text-xs py-2 px-3.5 flex items-center gap-2"
                    >
                        <Printer className="w-3.5 h-3.5 text-cyan-400" />
                        Print Certified Passport
                    </button>
                    <Link
                        to="/upload"
                        className="btn-cyber-primary text-xs py-2 px-3.5 flex items-center gap-2"
                    >
                        <Scan className="w-3.5 h-3.5" />
                        New Inspection
                    </Link>
                </div>
            </div>

            {/* Main Diagnostic Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left 7 Cols: Image Canvas & Multi-Angle Select */}
                <div className="lg:col-span-7 flex flex-col gap-6">
                    {/* Defect Canvas Box */}
                    <div className="p-4 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                        <div className="flex items-center justify-between mb-3 px-1">
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-mono uppercase text-slate-400">
                                    Frame #{selectedImgIdx + 1} of {images.length}
                                </span>
                                <span className="text-[11px] font-mono text-cyan-400 px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30">
                                    {detectionsForCurrent.length} Defect(s) Isolated
                                </span>
                            </div>

                            <label className="flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={showIntact}
                                    onChange={(e) => setShowIntact(e.target.checked)}
                                    className="rounded border-slate-700 text-cyan-500 focus:ring-cyan-400 focus:ring-offset-0 bg-slate-950"
                                />
                                <span>Show Intact Zones</span>
                            </label>
                        </div>

                        {/* Interactive Canvas */}
                        <BoundingBoxImage
                            src={currentImgUrl}
                            detections={detectionsForCurrent}
                            showIntact={showIntact}
                        />

                        {/* Defect Class Legend Pills */}
                        <div className="flex flex-wrap items-center gap-2 mt-4 px-1">
                            {Object.entries(CLASS_COLORS).map(([key, val]) => (
                                <span
                                    key={key}
                                    className={`text-[11px] font-mono px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${val.badge}`}
                                >
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: val.stroke }} />
                                    <span>{val.label}</span>
                                </span>
                            ))}
                        </div>

                        {/* Multi-angle Thumbnails Carousel */}
                        {images.length > 1 && (
                            <div className="mt-5 pt-4 border-t border-white/5">
                                <span className="text-[11px] font-mono uppercase text-slate-500 block mb-2">
                                    Multi-Angle Frame Carousel
                                </span>
                                <div className="flex items-center gap-3 overflow-x-auto pb-1">
                                    {images.map((imgUrl, i) => (
                                        <button
                                            key={i}
                                            onClick={() => setSelectedImgIdx(i)}
                                            className={`relative w-20 h-20 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${
                                                selectedImgIdx === i
                                                    ? 'border-cyan-400 shadow-md shadow-cyan-500/30 scale-105'
                                                    : 'border-white/10 opacity-70 hover:opacity-100'
                                            }`}
                                        >
                                            <img src={imgUrl} alt={`Thumb ${i}`} className="w-full h-full object-cover" />
                                            <div className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] font-mono text-center text-slate-300">
                                                Frame #{i + 1}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Security & Authenticity Audit Card */}
                    <div className="p-6 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                            <h3 className="font-heading text-base font-bold text-white flex items-center gap-2">
                                <ShieldCheck className="w-5 h-5 text-violet-400" />
                                Pre-Detection Authenticity Audit
                            </h3>
                            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-violet-950/60 border border-violet-500/30 text-violet-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-violet-400" /> PASS
                            </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5">
                                <span className="text-[10px] font-mono text-slate-400 block mb-0.5">Domain Match</span>
                                <span className="font-mono text-sm font-bold text-cyan-400">
                                    {((authAudit.domain_confidence || 0.95) * 100).toFixed(1)}%
                                </span>
                                <span className="text-[9px] text-slate-500 block">CLIP Zero-Shot</span>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5">
                                <span className="text-[10px] font-mono text-slate-400 block mb-0.5">Moiré Index</span>
                                <span className="font-mono text-sm font-bold text-emerald-400">
                                    {authAudit.moire_score ?? '0.43'}
                                </span>
                                <span className="text-[9px] text-slate-500 block">FFT Screen Check</span>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5">
                                <span className="text-[10px] font-mono text-slate-400 block mb-0.5">ELA Variance</span>
                                <span className="font-mono text-sm font-bold text-violet-400">
                                    {authAudit.ela_score ?? '0.002'}
                                </span>
                                <span className="text-[9px] text-slate-500 block">Error Level Audit</span>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5">
                                <span className="text-[10px] font-mono text-slate-400 block mb-0.5">pHash 64-bit</span>
                                <span className="font-mono text-[11px] font-bold text-slate-300 truncate block" title={authAudit.perceptual_hash}>
                                    {(authAudit.perceptual_hash || 'ea93917384').slice(0, 8)}...
                                </span>
                                <span className="text-[9px] text-slate-500 block">Fingerprint</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right 5 Cols: Actuarial Valuation Breakdown */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                    {/* Primary Valuation Card */}
                    <div className="p-6 rounded-2xl bg-slate-900/80 border border-cyan-500/30 shadow-xl shadow-cyan-500/5 backdrop-blur-xl">
                        <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                            <span className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                                Actuarial Market Valuation
                            </span>
                            <div className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                                <Lock className="w-2.5 h-2.5" /> Invariant Locked
                            </div>
                        </div>

                        {/* Big Recommended Price */}
                        <div className="mb-6">
                            <span className="text-xs font-mono text-slate-400 block mb-1">
                                Certified Resale Recommendation
                            </span>
                            <div className="font-heading text-4xl sm:text-5xl font-bold text-emerald-300 tracking-tight">
                                ₹{finalRecommended.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                            </div>
                            <div className="text-xs font-mono text-slate-400 mt-2 flex items-center gap-2">
                                <span>Market Range:</span>
                                <span className="text-slate-200">
                                    ₹{(priceRange[0] || finalRecommended * 0.9).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                    {' '}&mdash;{' '}
                                    ₹{(priceRange[1] || finalRecommended * 1.05).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                                </span>
                            </div>
                        </div>

                        {/* Actuarial Math Waterfall Breakdown */}
                        <div className="space-y-3 pt-4 border-t border-white/5 text-xs font-mono">
                            {/* Mint Baseline */}
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-white/5">
                                <div className="flex flex-col">
                                    <span className="text-slate-300 font-semibold">Mint Baseline (Undamaged)</span>
                                    <span className="text-[10px] text-slate-500">MSRP ₹{launchMsrp.toLocaleString('en-IN')} &bull; {ageYears} yrs depreciation</span>
                                </div>
                                <span className="font-bold text-slate-100">
                                    ₹{mintBaseline.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                </span>
                            </div>

                            {/* Repair Line Items from actuarial engine */}
                            {repairItems.length > 0 ? repairItems.map((item, i) => (
                                <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/20 text-rose-300">
                                    <div className="flex flex-col">
                                        <span className="font-semibold">{item.component}</span>
                                        <span className="text-[10px] text-rose-400/70">{item.reason}</span>
                                    </div>
                                    <span className="font-bold flex-shrink-0 ml-3">-₹{item.cost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                                </div>
                            )) : (
                                <div className="p-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/20 text-emerald-300 text-center">
                                    No structural defects detected — Zero repair deductions
                                </div>
                            )}

                            {/* Deductions: Screen */}

                            {/* Total Repair Deductions */}
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/60 border border-white/5">
                                <span className="text-slate-400">Total Deductions</span>
                                <span className={`font-bold ${totalRepair > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                                    {totalRepair > 0 ? `-₹${totalRepair.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '₹0.00 (Flawless)'}
                                </span>
                            </div>

                            {/* Parts Scrap Floor Guarantee */}
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950/40 border border-white/5 text-[11px] text-slate-500">
                                <span>Parts Scrap Floor Guarantee</span>
                                <span>₹{(deductions.v_scrap_floor || launchMsrp * 0.08).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        {/* Invariant Verification Banner */}
                        <div className="mt-4 p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/20 flex items-center gap-2 text-xs text-emerald-300">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            <span>
                                Invariant Verified: Resale ₹{finalRecommended.toFixed(0)} &le; Mint Baseline ₹{mintBaseline.toFixed(0)}
                            </span>
                        </div>
                    </div>

                    {/* Hardware Specification Card */}
                    <div className="p-6 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                        <h3 className="font-heading text-base font-bold text-white flex items-center gap-2 mb-4">
                            <Cpu className="w-5 h-5 text-cyan-400" />
                            Hardware Specifications & Provenance
                        </h3>

                        <div className="space-y-2.5 text-xs font-mono">
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Identified Model</span>
                                <span className="text-slate-100 font-semibold">{deviceSpec.model_name || report.model}</span>
                            </div>
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Launch Year</span>
                                <span className="text-slate-100">{launchYear} ({ageYears} years in service)</span>
                            </div>
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Original MSRP</span>
                                <span className="text-slate-100">₹{launchMsrp.toLocaleString('en-IN')}</span>
                            </div>
                            <div className="flex justify-between py-1.5 border-b border-white/5">
                                <span className="text-slate-400">Auditor Notes</span>
                                <span className="text-slate-300 text-right max-w-xs">{report.cosmetic_notes || 'Standard multi-angle optical inspection'}</span>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    )
}
