import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
    ArrowRight,
    BadgeCheck,
    Camera,
    Fingerprint,
    Gavel,
    IndianRupee,
    Laptop,
    MessageSquare,
    ScanSearch,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Tablet,
    Tv,
    Watch,
    Workflow,
} from 'lucide-react'
import AgentTimeline from '../components/AgentTimeline'
import { useAuth } from '../context/AuthContext'

// Illustrative run (matches the example numbers used across the site).
const DEMO = [
    { key: 'upload', title: 'Read 4 photos', detail: 'Front, back and both edges' },
    { key: 'identify', title: 'Identified Apple iPhone 13', detail: '2021 model · launched at ₹79,900' },
    { key: 'scan', title: 'Found 2 light scratches', detail: 'Both cosmetic · back panel' },
    { key: 'verify', title: 'Photos verified', detail: 'Not reused · no editing traces · a real device' },
    { key: 'price', title: 'Priced at ₹26,700', detail: '5 years old · −₹1,100 for cosmetic wear' },
]

const FEATURES = [
    {
        Icon: ScanSearch,
        title: 'Damage severity, not just “damaged”',
        text: 'Cracks, scratches, dents, stains, display faults and broken parts are located on phones, tablets, laptops, watches and TVs, then graded A+ to D.',
        wide: true,
    },
    { Icon: IndianRupee, title: 'Fair price for any age', text: 'Priced from launch price, age and end of software support, then adjusted for repairs. Every step is shown.' },
    { Icon: Fingerprint, title: 'Photo forensics', text: 'Flags photos reused from other listings, editing traces and photos of screens.' },
    { Icon: MessageSquare, title: 'Ask the agent', text: 'Buyers ask questions and get answers grounded in the inspection itself.' },
    { Icon: BadgeCheck, title: 'Seller trust score', text: 'Built from how accurately sellers describe condition, photo authenticity and dispute history.' },
    {
        Icon: Gavel,
        title: 'Evidence-based disputes',
        text: 'Buyers upload photos of what arrived; the agent compares them with the original inspection and suggests a fair outcome.',
        full: true,
    },
]

const STEPS = [
    { Icon: Camera, title: 'Drop in photos', text: 'Front, back and edges. Pick the model, or let the agent recognise it.' },
    { Icon: Workflow, title: 'The agent investigates', text: 'Identifies the device, scans every photo, runs forensics and works out the price.' },
    { Icon: ShieldCheck, title: 'Share a verified report', text: 'Grade, fair price and photo checks, with a public link buyers can question.' },
]

const DEVICES = [
    [Smartphone, 'Phones'],
    [Tablet, 'Tablets'],
    [Laptop, 'Laptops'],
    [Watch, 'Smartwatches'],
    [Tv, 'TVs'],
]

function AgentRunDemo() {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const [i, setI] = useState(reduce ? DEMO.length : 0)
    const finished = i >= DEMO.length

    useEffect(() => {
        if (reduce) return
        const t = setTimeout(() => setI((v) => (v >= DEMO.length ? 0 : v + 1)), finished ? 4000 : 1300)
        return () => clearTimeout(t)
    }, [i, finished, reduce])

    const steps = DEMO.map((s, k) => ({ ...s, status: k < i ? 'done' : k === i ? 'running' : 'pending', detail: k < i ? s.detail : null }))

    return (
        <div className="card relative overflow-hidden p-0 shadow-2xl shadow-black/40" aria-label="Example agent run">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
                    <span className="relative flex h-2 w-2">
                        {!finished && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-60" />}
                        <span className={`relative inline-flex h-2 w-2 rounded-full ${finished ? 'bg-emerald-400' : 'bg-brand-400'}`} />
                    </span>
                    Example agent run
                </div>
                <span className="font-mono text-[11px] text-zinc-500">iphone-13-listing</span>
            </div>

            <div className="grid gap-5 p-5 sm:grid-cols-[112px_minmax(0,1fr)]">
                {/* Device being scanned */}
                <div className="relative mx-auto hidden h-48 w-24 overflow-hidden rounded-[22px] border border-white/15 bg-gradient-to-b from-ink-700 to-ink-850 sm:block" aria-hidden>
                    <div className="absolute left-1/2 top-2 h-1.5 w-8 -translate-x-1/2 rounded-full bg-black/60" />
                    <div className="absolute inset-2 top-5 rounded-2xl bg-gradient-to-br from-ink-800 via-ink-900 to-black" />
                    {i > 2 && <div className="absolute bottom-10 left-5 h-6 w-6 rounded border-2 border-amber-300/80" />}
                    {i > 2 && <div className="absolute right-4 top-16 h-4 w-8 rounded border-2 border-amber-300/80" />}
                    {!finished && <div className="absolute inset-x-0 top-0 h-12 animate-scan-line bg-gradient-to-b from-transparent via-brand-300/25 to-transparent" />}
                </div>

                <div className="min-w-0">
                    <AgentTimeline steps={steps} />
                </div>
            </div>

            <div className={`grid grid-cols-3 border-t border-white/[0.06] transition-opacity duration-500 ${finished ? 'opacity-100' : 'opacity-30'}`}>
                {[
                    ['Grade', 'A', 'text-emerald-300'],
                    ['Fair price', '₹26,700', 'text-zinc-50'],
                    ['Photos', 'Verified', 'text-brand-300'],
                ].map(([k, v, cls]) => (
                    <div key={k} className="border-r border-white/[0.06] px-4 py-3 last:border-r-0">
                        <p className="text-[11px] text-zinc-500">{k}</p>
                        <p className={`mt-0.5 font-semibold ${cls}`}>{v}</p>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default function Landing() {
    const { user } = useAuth()
    const cta = user ? '/inspections/new' : '/signup'
    return (
        <>
            <section className="relative overflow-hidden">
                <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
                <div className="container-page relative grid items-center gap-12 pb-10 pt-14 sm:pb-12 sm:pt-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
                    <div className="animate-fade-up">
                        <p className="inline-flex items-center gap-2 rounded-full border border-brand-400/25 bg-brand-400/[0.07] px-3 py-1 text-xs font-medium text-brand-200">
                            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Agentic inspection for used electronics
                        </p>
                        <h1 className="mt-5 text-4xl font-semibold tracking-tight text-zinc-50 sm:text-6xl sm:leading-[1.05]">
                            An AI agent that <span className="text-gradient">inspects, prices and verifies</span> used devices.
                        </h1>
                        <p className="mt-5 max-w-xl text-lg leading-relaxed text-zinc-400">
                            Hand it photos. It recognises the device, grades every crack and scratch, checks the photos are genuine and recommends a fair price,
                            showing its work at every step.
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link to={cta} className="btn-primary px-5 py-3">
                                Run an inspection <ArrowRight className="h-4 w-4" aria-hidden />
                            </Link>
                            {!user && (
                                <Link to="/login" className="btn-secondary px-5 py-3">
                                    Log in
                                </Link>
                            )}
                        </div>
                        <ul className="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-500" aria-label="Supported devices">
                            {DEVICES.map(([Icon, label]) => (
                                <li key={label} className="flex items-center gap-1.5">
                                    <Icon className="h-4 w-4" aria-hidden /> {label}
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="animate-fade-up [animation-delay:120ms]">
                        <AgentRunDemo />
                    </div>
                </div>
            </section>

            <section className="container-page pb-16 pt-10 sm:pb-20 sm:pt-12" aria-labelledby="features-title">
                <p className="eyebrow text-brand-300/80">Capabilities</p>
                <h2 id="features-title" className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
                    A complete trust layer for second-hand listings
                </h2>
                <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {FEATURES.map(({ Icon, title, text, wide, full }) => (
                        <div key={title} className={`card card-hover p-6 ${wide ? 'lg:col-span-2' : ''} ${full ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-400/10 text-brand-300 ring-1 ring-brand-400/20">
                                <Icon className="h-5 w-5" aria-hidden />
                            </span>
                            <h3 className="mt-4 font-semibold text-zinc-50">{title}</h3>
                            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{text}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="border-y border-white/[0.06] bg-ink-900/40" aria-labelledby="how-title">
                <div className="container-page py-16 sm:py-20">
                    <p className="eyebrow text-brand-300/80">How a run works</p>
                    <h2 id="how-title" className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
                        From photos to a verified report in seconds
                    </h2>
                    <ol className="relative mt-10 grid gap-8 sm:grid-cols-3">
                        <span className="absolute left-5 right-5 top-5 hidden h-px bg-gradient-to-r from-brand-400/50 via-brand-400/20 to-transparent sm:block" aria-hidden />
                        {STEPS.map(({ Icon, title, text }, i) => (
                            <li key={title} className="relative">
                                <span className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-ink-850 text-brand-300">
                                    <Icon className="h-5 w-5" aria-hidden />
                                </span>
                                <p className="mt-4 font-mono text-xs text-zinc-500">0{i + 1}</p>
                                <h3 className="mt-1 font-semibold text-zinc-50">{title}</h3>
                                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{text}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            <section className="container-page py-16 sm:py-20">
                <div className="relative overflow-hidden rounded-3xl border border-brand-400/20 bg-gradient-to-br from-brand-400/[0.12] via-ink-900 to-ink-900 px-6 py-12 text-center sm:px-12">
                    <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl" aria-hidden />
                    <h2 className="relative text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">Know exactly what you're buying.</h2>
                    <p className="relative mx-auto mt-3 max-w-lg text-zinc-400">Create an account and run your first inspection. It takes about a minute.</p>
                    <Link to={cta} className="btn-primary relative mt-8 px-5 py-3">
                        Start an agent run <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                </div>
            </section>
        </>
    )
}
