import { CircleCheck, CircleMinus, CircleX, Fingerprint, Info, TriangleAlert } from 'lucide-react'
import { AuthBadge } from './Badges'

const ICON = {
    pass: { Icon: CircleCheck, cls: 'text-emerald-300', label: 'Passed' },
    warn: { Icon: TriangleAlert, cls: 'text-amber-300', label: 'Warning' },
    fail: { Icon: CircleX, cls: 'text-rose-300', label: 'Failed' },
    info: { Icon: Info, cls: 'text-zinc-500', label: 'Info' },
    skipped: { Icon: CircleMinus, cls: 'text-zinc-600', label: 'Not checked' },
}

const CHECK_NAMES = {
    reuse: 'Photo reuse',
    metadata: 'Camera metadata',
    edits: 'Editing traces',
    screen_photo: 'Photo of a screen',
    subject: 'Shows a real device',
    model_match: 'Matches listed model',
}

// The same result on several photos is shown once, e.g. "Photos 1, 2".
function group(checks) {
    const map = new Map()
    for (const c of checks) {
        const key = `${c.check}|${c.status}|${c.detail}`
        const entry = map.get(key) || { ...c, photos: [] }
        if (c.image_index != null) entry.photos.push(c.image_index + 1)
        map.set(key, entry)
    }
    const order = { fail: 0, warn: 1, pass: 2, info: 3, skipped: 4 }
    return [...map.values()].sort((a, b) => order[a.status] - order[b.status])
}

export default function AuthenticityPanel({ authenticity }) {
    if (!authenticity) return null
    return (
        <section className="card p-5 sm:p-6" aria-labelledby="auth-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="auth-title" className="section-title flex items-center gap-2">
                    <Fingerprint className="h-4 w-4 text-brand-300" aria-hidden /> Photo forensics
                </h2>
                <AuthBadge status={authenticity.status} />
            </div>
            <p className="mt-1.5 text-sm text-zinc-400">{authenticity.summary}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {group(authenticity.checks).map((c, i) => {
                    const { Icon, cls, label } = ICON[c.status] || ICON.info
                    return (
                        <li key={i} className="flex gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-sm">
                            <Icon className={`mt-0.5 h-4 w-4 flex-none ${cls}`} aria-label={label} />
                            <div className="min-w-0">
                                <span className="font-medium text-zinc-100">{CHECK_NAMES[c.check] || c.check}</span>
                                {c.photos.length > 0 && <span className="text-zinc-500"> · Photo {c.photos.join(', ')}</span>}
                                <p className="mt-0.5 text-zinc-400">{c.detail}</p>
                            </div>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
