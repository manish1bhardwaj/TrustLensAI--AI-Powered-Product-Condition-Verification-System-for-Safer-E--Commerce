const LEVEL_COLOR = {
    excellent: 'text-emerald-600',
    good: 'text-brand-700',
    fair: 'text-amber-600',
    low: 'text-rose-600',
    new: 'text-slate-500',
}

function Ring({ score, level }) {
    const r = 26
    const c = 2 * Math.PI * r
    return (
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeWidth="6" className="text-slate-100" />
            <circle
                cx="32"
                cy="32"
                r={r}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(score / 100) * c} ${c}`}
                className={LEVEL_COLOR[level] || LEVEL_COLOR.new}
            />
        </svg>
    )
}

export default function TrustCard({ trust, title = 'Seller trust score', sellerName }) {
    if (!trust) return null
    return (
        <section className="card p-5" aria-label={title}>
            <h2 className="section-title">{title}</h2>
            {sellerName && <p className="text-sm text-slate-500">{sellerName}</p>}
            <div className="mt-3 flex items-center gap-4">
                <div className="relative">
                    <Ring score={trust.score} level={trust.level} />
                    <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-slate-900">{trust.score}</span>
                </div>
                <div>
                    <p className={`font-semibold ${LEVEL_COLOR[trust.level]}`}>{trust.label}</p>
                    <p className="text-xs text-slate-500">
                        Based on {trust.inspections} inspection{trust.inspections === 1 ? '' : 's'}
                        {trust.provisional && ' · builds up with more history'}
                    </p>
                </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
                {trust.factors.map((f) => (
                    <div key={f.key} className="flex justify-between gap-3">
                        <dt className="text-slate-600">{f.label}</dt>
                        <dd className="text-right font-medium text-slate-800">{f.value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}
