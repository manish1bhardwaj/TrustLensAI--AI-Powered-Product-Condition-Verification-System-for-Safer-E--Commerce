import { Circle, CircleCheck, CircleX, LoaderCircle, TriangleAlert } from 'lucide-react'

// One visual language for everything the agent does: planned, running, done, warning, failed.
const STATUS = {
    pending: { Icon: Circle, wrap: 'bg-white/[0.03] text-zinc-600 ring-white/10', label: 'Pending' },
    running: { Icon: LoaderCircle, wrap: 'bg-brand-400/10 text-brand-300 ring-brand-400/40 shadow-[0_0_16px_-2px_rgba(45,212,191,0.6)]', spin: true, label: 'In progress' },
    done: { Icon: CircleCheck, wrap: 'bg-brand-400/10 text-brand-300 ring-brand-400/30', label: 'Done' },
    warn: { Icon: TriangleAlert, wrap: 'bg-amber-400/10 text-amber-300 ring-amber-400/30', label: 'Needs attention' },
    error: { Icon: CircleX, wrap: 'bg-rose-400/10 text-rose-300 ring-rose-400/30', label: 'Failed' },
}

export function StatusIcon({ status }) {
    const s = STATUS[status] || STATUS.pending
    return (
        <span className={`relative z-10 flex h-6 w-6 flex-none items-center justify-center rounded-full ring-1 ${s.wrap}`}>
            <s.Icon className={`h-3.5 w-3.5 ${s.spin ? 'animate-spin' : ''}`} aria-label={s.label} />
        </span>
    )
}

// steps: [{ key, title, detail?, status }]
export default function AgentTimeline({ steps }) {
    return (
        <ol className="relative">
            {steps.map((s, i) => (
                <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < steps.length - 1 && (
                        <span
                            className={`absolute left-[11.5px] top-6 h-[calc(100%-1.5rem)] w-px ${s.status === 'done' ? 'bg-brand-400/40' : 'bg-white/10'}`}
                            aria-hidden
                        />
                    )}
                    <StatusIcon status={s.status} />
                    <div className="min-w-0 pt-0.5">
                        <p className={`text-sm font-medium ${s.status === 'pending' ? 'text-zinc-500' : 'text-zinc-100'}`}>{s.title}</p>
                        {s.detail && <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{s.detail}</p>}
                    </div>
                </li>
            ))}
        </ol>
    )
}
