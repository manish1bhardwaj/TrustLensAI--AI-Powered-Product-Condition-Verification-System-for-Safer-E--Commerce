import { Link } from 'react-router-dom'
import { ArrowRight, BadgeCheck, Gavel, IndianRupee, MessageSquare, ScanSearch, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const FEATURES = [
    {
        Icon: ScanSearch,
        title: 'Damage severity, not just “damaged”',
        text: 'Cracks, scratches, dents, stains, display faults and broken parts are located on phones, tablets, laptops, watches and TVs, then graded A+ to D, separating cosmetic wear from damage that affects use.',
    },
    {
        Icon: IndianRupee,
        title: 'Fair price for any age',
        text: 'A 2014 phone is priced from its launch price, its age and the end of its software support, then adjusted for repairs. Every step is shown.',
    },
    {
        Icon: ShieldCheck,
        title: 'Photo fraud checks',
        text: 'Detects photos reused from other listings, signs of editing and photos of screens. Checks we cannot run are marked as not checked.',
    },
    {
        Icon: MessageSquare,
        title: 'Plain-language reports and Q&A',
        text: 'Buyers read what the damage means for daily use and can ask questions answered from the inspection itself.',
    },
    {
        Icon: BadgeCheck,
        title: 'Seller trust score',
        text: 'Built from how accurately sellers describe condition, how genuine their photos are, and their dispute history.',
    },
    {
        Icon: Gavel,
        title: 'Evidence-based disputes',
        text: 'Buyers upload photos of what arrived; TrustLens compares them with the original inspection and suggests a fair outcome.',
    },
]

const STEPS = [
    ['Pick the device', 'Search our catalog or enter the launch year and price for any device.'],
    ['Upload 1–6 photos', 'Front, back and edges in good light. Originals keep camera metadata for fraud checks.'],
    ['Share the report', 'Get a grade, fair price and authenticity result, with a public link for buyers.'],
]

export default function Landing() {
    const { user } = useAuth()
    const cta = user ? '/inspections/new' : '/signup'
    return (
        <>
            <section className="border-b border-slate-200 bg-white">
                <div className="container-page grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2">
                    <div>
                        <p className="badge bg-brand-50 text-brand-700 ring-brand-600/20">For used, refurbished & open-box electronics</p>
                        <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">Know exactly what you're buying.</h1>
                        <p className="mt-4 max-w-xl text-lg text-slate-600">
                            TrustLens AI inspects product photos, explains the damage in plain language, recommends a fair price and checks the photos are
                            genuine, so buyers and sellers can trust second-hand listings.
                        </p>
                        <div className="mt-8 flex flex-wrap gap-3">
                            <Link to={cta} className="btn-primary px-5 py-3">
                                Inspect a device <ArrowRight className="h-4 w-4" aria-hidden />
                            </Link>
                            {!user && (
                                <Link to="/login" className="btn-secondary px-5 py-3">
                                    Log in
                                </Link>
                            )}
                        </div>
                    </div>

                    <div className="card p-6" aria-label="Example report">
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Example report</p>
                                <p className="mt-1 text-lg font-semibold text-slate-900">Apple iPhone 13</p>
                                <p className="text-sm text-slate-500">2021 model · 5 years old</p>
                            </div>
                            <span className="badge bg-emerald-50 text-emerald-700 ring-emerald-600/20">Grade A · Excellent</span>
                        </div>
                        <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                            <span className="font-semibold">Daily use:</span> Light cosmetic wear only. It does not affect how the device works.
                        </div>
                        <dl className="mt-5 space-y-2 text-sm">
                            {[
                                ['Launch price (2021)', '₹79,900'],
                                ['Market value in mint condition', '₹27,800'],
                                ['Cosmetic wear (4%)', '−₹1,100'],
                            ].map(([k, v]) => (
                                <div key={k} className="flex justify-between">
                                    <dt className="text-slate-600">{k}</dt>
                                    <dd className={v.startsWith('−') ? 'text-rose-700' : 'text-slate-900'}>{v}</dd>
                                </div>
                            ))}
                            <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
                                <dt>Fair price</dt>
                                <dd>₹26,700</dd>
                            </div>
                        </dl>
                        <p className="mt-4 flex items-center gap-2 text-sm text-emerald-700">
                            <ShieldCheck className="h-4 w-4" aria-hidden /> Photos verified: not reused, no editing traces
                        </p>
                    </div>
                </div>
            </section>

            <section className="container-page py-16" aria-labelledby="features-title">
                <h2 id="features-title" className="text-2xl font-bold tracking-tight text-slate-900">
                    A complete trust layer for second-hand listings
                </h2>
                <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {FEATURES.map(({ Icon, title, text }) => (
                        <div key={title} className="card p-5">
                            <Icon className="h-6 w-6 text-brand-700" aria-hidden />
                            <h3 className="mt-3 font-semibold text-slate-900">{title}</h3>
                            <p className="mt-1 text-sm text-slate-600">{text}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="border-t border-slate-200 bg-white" aria-labelledby="how-title">
                <div className="container-page py-16">
                    <h2 id="how-title" className="text-2xl font-bold tracking-tight text-slate-900">
                        How it works
                    </h2>
                    <ol className="mt-8 grid gap-6 sm:grid-cols-3">
                        {STEPS.map(([title, text], i) => (
                            <li key={title} className="flex gap-4">
                                <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">{i + 1}</span>
                                <div>
                                    <h3 className="font-semibold text-slate-900">{title}</h3>
                                    <p className="mt-1 text-sm text-slate-600">{text}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                    <Link to={cta} className="btn-primary mt-10 px-5 py-3">
                        Start an inspection <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                </div>
            </section>
        </>
    )
}
