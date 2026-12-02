import { CircleCheck, CircleMinus, CircleX, Info, TriangleAlert } from 'lucide-react'
import { AuthBadge } from './Badges'

const ICON = {
    pass: { Icon: CircleCheck, cls: 'text-emerald-600', label: 'Passed' },
    warn: { Icon: TriangleAlert, cls: 'text-amber-500', label: 'Warning' },
    fail: { Icon: CircleX, cls: 'text-rose-600', label: 'Failed' },
    info: { Icon: Info, cls: 'text-slate-400', label: 'Info' },
    skipped: { Icon: CircleMinus, cls: 'text-slate-300', label: 'Not checked' },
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
        <section className="card p-5" aria-labelledby="auth-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="auth-title" className="section-title">
                    Photo authenticity
                </h2>
                <AuthBadge status={authenticity.status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">{authenticity.summary}</p>
            <ul className="mt-4 space-y-3">
                {group(authenticity.checks).map((c, i) => {
                    const { Icon, cls, label } = ICON[c.status] || ICON.info
                    return (
                        <li key={i} className="flex gap-3 text-sm">
                            <Icon className={`mt-0.5 h-4 w-4 flex-none ${cls}`} aria-label={label} />
                            <div>
                                <span className="font-medium text-slate-800">{CHECK_NAMES[c.check] || c.check}</span>
                                {c.photos.length > 0 && <span className="text-slate-400"> · Photo {c.photos.join(', ')}</span>}
                                <p className="text-slate-600">{c.detail}</p>
                            </div>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
