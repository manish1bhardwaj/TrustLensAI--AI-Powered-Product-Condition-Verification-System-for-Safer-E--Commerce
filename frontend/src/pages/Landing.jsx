import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
    Scan,
    ShieldCheck,
    Cpu,
    Sparkles,
    ArrowRight,
    CheckCircle2,
    Activity,
    Layers,
    DollarSign,
    Zap,
    Lock,
    Eye,
    TrendingDown,
    Crosshair
} from 'lucide-react'

const capabilities = [
    {
        icon: Crosshair,
        title: 'Zero-Shot Domain Gatekeeper',
        desc: 'CLIP / SigLIP neural gate immediately rejects non-electronic uploads (mirrors, car windshields, stock photos) before compute runs.',
        badge: 'Anti-Spoofing',
        color: 'from-cyan-500/20 to-blue-500/20',
        border: 'border-cyan-500/30',
        text: 'text-cyan-400'
    },
    {
        icon: Eye,
        title: 'Screen-on-Screen FFT Forensics',
        desc: '2D Fast Fourier Transform (FFT) catches high-frequency Moiré interference patterns when someone photographs a digital monitor.',
        badge: 'Tampering Proof',
        color: 'from-violet-500/20 to-purple-500/20',
        border: 'border-violet-500/30',
        text: 'text-violet-400'
    },
    {
        icon: Cpu,
        title: 'YOLOv8 Class-Adaptive Defect Isolation',
        desc: 'Custom confidence-thresholded object detection isolates screen cracks, body scratches, and stains while suppressing glossy glare.',
        badge: 'Vision AI',
        color: 'from-emerald-500/20 to-teal-500/20',
        border: 'border-emerald-500/30',
        text: 'text-emerald-400'
    },
    {
        icon: DollarSign,
        title: 'Actuarial Hardware Valuation',
        desc: 'Multi-parameter market depreciation (Cobb-Douglas model) locks value strictly below mint baseline and above certified scrap floor.',
        badge: 'Math Invariant',
        color: 'from-amber-500/20 to-orange-500/20',
        border: 'border-amber-500/30',
        text: 'text-amber-400'
    }
]

const pipelineSteps = [
    {
        step: '01',
        title: 'Image Capture & Hashing',
        desc: 'Multi-angle photos are fingerprinted via 64-bit Perceptual Hash (pHash) to detect duplicate or recycled internet listings.',
        icon: Layers
    },
    {
        step: '02',
        title: 'Multimodal Spec ID',
        desc: 'Vision AI inspects camera geometry, chassis markings, or Settings screenshot to identify exact model, launch year, and hardware age.',
        icon: Cpu
    },
    {
        step: '03',
        title: 'Deep Defect Segmentation',
        desc: 'YOLOv8 scans bounding boxes, classifies damage classes, and calculates area percentages across front, back, and frame.',
        icon: Scan
    },
    {
        step: '04',
        title: 'Actuarial Audit Report',
        desc: 'Instant diagnostic passport with severity index (0-10), repair cost breakdown, and certified resale valuation.',
        icon: ShieldCheck
    }
]

export default function Landing() {
    // 3D Card Tilt State
    const cardRef = useRef(null)
    const [tilt, setTilt] = useState({ x: 0, y: 0 })

    const handleMouseMove = (e) => {
        if (!cardRef.current) return
        const rect = cardRef.current.getBoundingClientRect()
        const x = (e.clientX - rect.left) / rect.width - 0.5
        const y = (e.clientY - rect.top) / rect.height - 0.5
        setTilt({ x: -(y * 18), y: x * 18 })
    }

    const handleMouseLeave = () => {
        setTilt({ x: 0, y: 0 })
    }

    return (
        <div className="relative min-h-screen overflow-hidden cyber-grid">
            {/* Ambient Lighting Orbs */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-gradient-to-tr from-cyan-500/10 via-violet-500/10 to-fuchsia-500/5 blur-[120px] pointer-events-none rounded-full" />
            <div className="absolute top-3/4 left-10 w-[450px] h-[300px] bg-cyan-600/5 blur-[100px] pointer-events-none rounded-full" />

            {/* HERO SECTION */}
            <section className="relative pt-12 pb-24 md:pt-20 md:pb-32 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
                    
                    {/* Left Copy */}
                    <div className="lg:col-span-7 flex flex-col gap-6">
                        {/* Live Status Pill */}
                        <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono w-fit backdrop-blur-md shadow-lg shadow-cyan-950/50">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400"></span>
                            </span>
                            <span>Autonomous Hardware Inspection Engine v2.5</span>
                        </div>

                        {/* Heading */}
                        <div className="flex flex-col gap-3">
                            <h1 className="font-heading text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[1.08]">
                                True Condition.{' '}
                                <span className="gradient-text-cyber block">
                                    Zero Guesswork.
                                </span>
                            </h1>
                            <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl font-light">
                                Enterprise-grade computer vision diagnostics for pre-owned electronics. Stop relying on self-reported condition and arbitrary pricing.
                            </p>
                        </div>

                        {/* Invariant Highlights */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                            <div className="p-3 rounded-xl bg-slate-900/50 border border-white/5 backdrop-blur-md">
                                <span className="text-[10px] font-mono uppercase text-slate-400 tracking-wider block">Vision Accuracy</span>
                                <span className="font-mono text-xl font-bold text-cyan-400 flex items-center gap-1">
                                    98.4% <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-900/50 border border-white/5 backdrop-blur-md">
                                <span className="text-[10px] font-mono uppercase text-slate-400 tracking-wider block">Anti-Spoofing</span>
                                <span className="font-mono text-xl font-bold text-violet-400 flex items-center gap-1">
                                    3-Gate <ShieldCheck className="w-3.5 h-3.5 text-violet-400" />
                                </span>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-900/50 border border-white/5 backdrop-blur-md col-span-2 sm:col-span-1">
                                <span className="text-[10px] font-mono uppercase text-slate-400 tracking-wider block">Actuarial Math</span>
                                <span className="font-mono text-xl font-bold text-emerald-400 flex items-center gap-1">
                                    Locked <Lock className="w-3.5 h-3.5 text-emerald-400" />
                                </span>
                            </div>
                        </div>

                        {/* CTA Row */}
                        <div className="flex flex-col sm:flex-row gap-4 pt-4">
                            <Link
                                to="/signup"
                                className="btn-cyber-primary group text-base py-3.5 px-7"
                            >
                                <span>Inspect Device Now</span>
                                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </Link>
                            <Link
                                to="/login"
                                className="btn-cyber-secondary text-base py-3.5 px-6"
                            >
                                Existing Auditor Login
                            </Link>
                        </div>
                    </div>

                    {/* Right Interactive 3D Showcase */}
                    <div className="lg:col-span-5 flex justify-center">
                        <div
                            ref={cardRef}
                            onMouseMove={handleMouseMove}
                            onMouseLeave={handleMouseLeave}
                            style={{
                                transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                                transition: 'transform 0.15s ease-out'
                            }}
                            className="relative w-full max-w-md aspect-[4/5] rounded-3xl p-5 bg-gradient-to-b from-slate-900/80 to-slate-950/90 border border-cyan-500/30 shadow-2xl shadow-cyan-500/10 backdrop-blur-2xl flex flex-col justify-between overflow-hidden group cursor-crosshair"
                        >
                            {/* Scanning Laser Beam */}
                            <div className="laser-scanner-line z-20" />

                            {/* Top HUD Telemetry */}
                            <div className="flex items-center justify-between z-10">
                                <div className="flex items-center gap-2">
                                    <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
                                    <span className="font-mono text-xs text-cyan-300 font-semibold tracking-wider">
                                        SCAN_MODE: LIVE_FFT
                                    </span>
                                </div>
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-cyan-300">
                                    CONF: 98.7%
                                </span>
                            </div>

                            {/* Simulated Device Screen Under Inspection */}
                            <div className="relative my-auto w-full h-[65%] rounded-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-black border border-white/10 p-4 flex flex-col justify-between overflow-hidden shadow-inner">
                                {/* Grid Lines inside scan */}
                                <div className="absolute inset-0 bg-[linear-gradient(rgba(6,182,212,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(6,182,212,0.06)_1px,transparent_1px)] bg-[size:16px_16px]" />

                                {/* Simulated Bounding Box 1: Crack */}
                                <div className="relative z-10 w-36 h-20 ml-auto mr-4 mt-2 border-2 border-rose-500 bg-rose-500/15 rounded p-1 flex flex-col justify-between shadow-[0_0_15px_rgba(244,63,94,0.4)]">
                                    <div className="flex justify-between items-center text-[9px] font-mono font-bold text-rose-300">
                                        <span>CRACK_01</span>
                                        <span className="px-1 bg-rose-950 rounded">92.4%</span>
                                    </div>
                                    <span className="text-[8px] font-mono text-rose-400">Area: 14.8% (Structural)</span>
                                </div>

                                {/* Simulated Bounding Box 2: Intact Zone */}
                                <div className="relative z-10 w-44 h-16 mr-auto ml-2 mb-2 border-2 border-emerald-400 bg-emerald-500/10 rounded p-1 flex flex-col justify-between shadow-[0_0_15px_rgba(16,185,129,0.3)]">
                                    <div className="flex justify-between items-center text-[9px] font-mono font-bold text-emerald-300">
                                        <span>INTACT_SURFACE</span>
                                        <span className="px-1 bg-emerald-950 rounded">99.1%</span>
                                    </div>
                                    <span className="text-[8px] font-mono text-emerald-400">OLED Digitizer OK</span>
                                </div>

                                {/* Crosshair Center */}
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
                                    <div className="w-12 h-12 border border-cyan-400/40 rounded-full flex items-center justify-center">
                                        <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full" />
                                    </div>
                                </div>
                            </div>

                            {/* Bottom Real-time Valuation Output */}
                            <div className="z-10 p-3 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-between backdrop-blur-md">
                                <div>
                                    <span className="text-[10px] font-mono uppercase text-slate-400 block">Identified Target</span>
                                    <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                                        iPhone 13 (2021, 5 yrs)
                                    </span>
                                </div>
                                <div className="text-right">
                                    <span className="text-[10px] font-mono uppercase text-emerald-400 block">Actuarial Resale</span>
                                    <span className="font-mono text-sm font-bold text-emerald-300">
                                        ₹28,500.00
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 4 CORE CAPABILITIES */}
            <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-cyan-500/10">
                <div className="text-center max-w-3xl mx-auto mb-16">
                    <span className="font-mono text-xs uppercase tracking-widest text-cyan-400 px-3 py-1 rounded-full bg-cyan-950/40 border border-cyan-500/30">
                        Multi-Stage Forensic Engine
                    </span>
                    <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white mt-4 tracking-tight">
                        Engineered to eliminate false positives and fake prices
                    </h2>
                    <p className="text-slate-400 mt-3 text-sm sm:text-base">
                        Every upload undergoes four sequential mathematical and deep learning validations.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {capabilities.map((c, i) => {
                        const Icon = c.icon
                        return (
                            <div
                                key={i}
                                className="glass-card-hover p-6 rounded-2xl flex flex-col justify-between border border-white/10 relative overflow-hidden group"
                            >
                                <div className="flex items-start justify-between mb-4">
                                    <div className={`p-3 rounded-xl bg-gradient-to-tr ${c.color} border ${c.border}`}>
                                        <Icon className={`w-6 h-6 ${c.text}`} />
                                    </div>
                                    <span className={`text-[11px] font-mono px-2.5 py-1 rounded-full border ${c.border} ${c.text} bg-slate-900/60`}>
                                        {c.badge}
                                    </span>
                                </div>

                                <h3 className="font-heading text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
                                    {c.title}
                                </h3>
                                <p className="text-slate-400 text-sm mt-2 leading-relaxed">
                                    {c.desc}
                                </p>
                            </div>
                        )
                    })}
                </div>
            </section>

            {/* DIAGNOSTIC PIPELINE STEPS */}
            <section id="workflow" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-cyan-500/10">
                <div className="text-center max-w-2xl mx-auto mb-16">
                    <span className="font-mono text-xs uppercase tracking-widest text-violet-400 px-3 py-1 rounded-full bg-violet-950/40 border border-violet-500/30">
                        Execution Pipeline
                    </span>
                    <h2 className="font-heading text-3xl sm:text-4xl font-bold text-white mt-4 tracking-tight">
                        From raw upload to certified actuarial valuation
                    </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {pipelineSteps.map((p, idx) => {
                        const Icon = p.icon
                        return (
                            <div
                                key={idx}
                                className="p-6 rounded-2xl bg-slate-900/50 border border-white/5 relative flex flex-col justify-between"
                            >
                                <div>
                                    <div className="flex items-center justify-between mb-6">
                                        <span className="font-mono text-2xl font-bold text-cyan-400/40">
                                            {p.step}
                                        </span>
                                        <div className="p-2.5 rounded-lg bg-slate-800/80 border border-white/10 text-cyan-300">
                                            <Icon className="w-5 h-5" />
                                        </div>
                                    </div>
                                    <h4 className="font-heading text-base font-bold text-white mb-2">
                                        {p.title}
                                    </h4>
                                    <p className="text-slate-400 text-xs leading-relaxed">
                                        {p.desc}
                                    </p>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </section>

            {/* FOOTER */}
            <footer className="border-t border-white/5 py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-500">
                <div className="flex items-center gap-2">
                    <Scan className="w-4 h-4 text-cyan-400" />
                    <span>TrustLens AI &copy; 2026. Enterprise Actuarial Inspection Platform.</span>
                </div>
                <div className="flex items-center gap-4 text-slate-400">
                    <span>YOLOv8 Class Adaptive</span>
                    <span>&bull;</span>
                    <span>CLIP Gatekeeper</span>
                    <span>&bull;</span>
                    <span>Cobb-Douglas Actuarial Engine</span>
                </div>
            </footer>
        </div>
    )
}
