import { BadgeCheck } from 'lucide-react'

const LEVEL = {
    excellent: { text: 'text-emerald-300', stroke: '#34d399' },
    good: { text: 'text-brand-300', stroke: '#2dd4bf' },
    fair: { text: 'text-amber-300', stroke: '#fbbf24' },
    low: { text: 'text-rose-300', stroke: '#fb7185' },
    new: { text: 'text-zinc-400', stroke: '#a1a1aa' },
}

function Ring({ score, level }) {
    const r = 26
    const c = 2 * Math.PI * r
    return (
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
            <circle
                cx="32"
                cy="32"
                r={r}
                fill="none"
                stroke={(LEVEL[level] || LEVEL.new).stroke}
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(score / 100) * c} ${c}`}
            />
        </svg>
    )
}

export default function TrustCard({ trust, title = 'Seller trust score', sellerName }) {
    if (!trust) return null
    const level = LEVEL[trust.level] || LEVEL.new
    return (
        <section className="card p-5" aria-label={title}>
            <h2 className="section-title flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-brand-300" aria-hidden /> {title}
            </h2>
            {sellerName && <p className="mt-0.5 text-sm text-zinc-500">{sellerName}</p>}
            <div className="mt-4 flex items-center gap-4">
                <div className="relative">
                    <Ring score={trust.score} level={trust.level} />
                    <span className="absolute inset-0 flex items-center justify-center text-lg font-bold text-zinc-50">{trust.score}</span>
                </div>
                <div>
                    <p className={`font-semibold ${level.text}`}>{trust.label}</p>
                    <p className="text-xs text-zinc-500">
                        Based on {trust.inspections} inspection{trust.inspections === 1 ? '' : 's'}
                        {trust.provisional && ' · builds up with more history'}
                    </p>
                </div>
            </div>
            <dl className="mt-4 space-y-2 border-t border-white/[0.06] pt-4 text-sm">
                {trust.factors.map((f) => (
                    <div key={f.key} className="flex justify-between gap-3">
                        <dt className="text-zinc-400">{f.label}</dt>
                        <dd className="text-right font-medium text-zinc-200">{f.value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}
