import { CircleCheck, Info, ScanEye, TriangleAlert, Workflow } from 'lucide-react'
import { AUTH_STATUS, categoryLabel, DETECTION_COLORS, DEVICE_SOURCE, formatDate, GRADE_HEX, inr, titleCase } from '../lib/format'
import AgentTimeline from './AgentTimeline'
import AuthenticityPanel from './AuthenticityPanel'
import { AuthBadge, GradeBadge } from './Badges'
import DetectionViewer from './DetectionViewer'
import PriceCard from './PriceCard'
import TrustCard from './TrustCard'

const USABILITY = {
    none: { Icon: CircleCheck, cls: 'border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-200' },
    low: { Icon: CircleCheck, cls: 'border-emerald-400/25 bg-emerald-400/[0.07] text-emerald-200' },
    medium: { Icon: TriangleAlert, cls: 'border-amber-400/25 bg-amber-400/[0.07] text-amber-200' },
    high: { Icon: TriangleAlert, cls: 'border-rose-400/25 bg-rose-400/[0.07] text-rose-200' },
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// What the agent did, rebuilt from the stored report (every line is backed by report data).
function traceSteps(report) {
    const { device, condition, valuation, authenticity, disclosure, images = [] } = report
    const steps = [{ key: 'photos', status: 'done', title: `Read ${plural(images.length, 'photo')}` }]
    if (device) {
        steps.push({
            key: 'identify',
            status: 'done',
            title: `Identified ${device.display_name}`,
            detail: [DEVICE_SOURCE[device.source], device.release_year && `${device.release_year} model`, device.launch_price && `launched at ${inr(device.launch_price)}`]
                .filter(Boolean)
                .join(' · '),
        })
    }
    const damage = condition.detections.filter((d) => d.impact !== 'none')
    const risky = damage.filter((d) => d.impact === 'functional_risk')
    steps.push({
        key: 'scan',
        status: risky.length ? 'warn' : 'done',
        title: damage.length ? `Found ${plural(damage.length, 'defect')}` : 'No visible damage found',
        detail: risky.length ? `${risky.length} may affect daily use` : damage.length ? 'All cosmetic' : 'Cracks, scratches, dents, stains, screen faults and broken parts checked',
    })
    if (authenticity) {
        const count = (s) => authenticity.checks.filter((c) => c.status === s).length
        const [pass, warn, fail] = [count('pass'), count('warn'), count('fail')]
        steps.push({
            key: 'verify',
            status: authenticity.status === 'verified' ? 'done' : authenticity.status === 'suspicious' ? 'error' : 'warn',
            title: AUTH_STATUS[authenticity.status]?.label || 'Checked photo authenticity',
            detail: [pass && `${pass} checks passed`, warn && `${warn} warnings`, fail && `${fail} failed`].filter(Boolean).join(' · ') || null,
        })
    }
    steps.push({
        key: 'price',
        status: 'done',
        title: `Priced at ${inr(valuation.recommended_price)}`,
        detail:
            valuation.age_years != null
                ? `${plural(valuation.age_years, 'year')} old${valuation.years_unsupported > 0 ? ' · past its software-update period' : ''}`
                : null,
    })
    if (disclosure) {
        steps.push({
            key: 'claim',
            status: disclosure.accurate ? 'done' : 'warn',
            title: disclosure.accurate ? "Seller's description matches the photos" : "Seller's description doesn't match the photos",
            detail: `Described as “${titleCase(disclosure.declared_condition)}”`,
        })
    }
    return steps
}

function GradeRing({ grade, label }) {
    const color = GRADE_HEX[grade] || GRADE_HEX.B
    return (
        <div className="relative flex h-28 w-28 flex-none items-center justify-center">
            <div className="absolute inset-0 rounded-full opacity-40 blur-xl" style={{ background: color }} aria-hidden />
            <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
                <circle cx="50" cy="50" r="44" fill="#0c0f14" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
                <circle cx="50" cy="50" r="44" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray="200 277" transform="rotate(-90 50 50)" />
            </svg>
            <div className="relative text-center">
                <p className="text-4xl font-bold leading-none tracking-tight text-zinc-50">{grade}</p>
                <p className="mt-1 text-[11px] font-medium text-zinc-400">{label}</p>
            </div>
        </div>
    )
}

function Findings({ detections }) {
    const damage = detections.filter((d) => d.impact !== 'none')
    if (!damage.length) return <p className="text-sm text-zinc-400">No cracks, scratches, dents or stains were found.</p>
    return (
        <ul className="divide-y divide-white/[0.06]">
            {damage.map((d, i) => {
                const c = DETECTION_COLORS[d.label] || DETECTION_COLORS.scratch
                return (
                    <li key={i} className="flex gap-3 py-3 text-sm first:pt-0 last:pb-0">
                        <span className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${c.dot}`} aria-hidden />
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-zinc-100">{titleCase(d.label)}</span>
                                <span className="text-zinc-500">Photo {d.image_index + 1}</span>
                                {d.impact === 'functional_risk' ? (
                                    <span className="badge bg-rose-400/10 text-rose-300 ring-rose-400/25">May affect use</span>
                                ) : (
                                    <span className="badge-neutral">Cosmetic</span>
                                )}
                            </div>
                            {d.note && <p className="mt-0.5 text-zinc-400">{d.note}</p>}
                        </div>
                    </li>
                )
            })}
        </ul>
    )
}

export default function ReportView({ report, actions, chat, disputes, publicView = false }) {
    const { device, condition, valuation, explanation: exp } = report
    const usability = USABILITY[exp.usability_level] || USABILITY.low
    const range = valuation.price_range

    return (
        <div className="container-page py-8 lg:py-10">
            {publicView && (
                <div className="mb-6 flex animate-fade-up gap-3 rounded-2xl border border-brand-400/20 bg-brand-400/[0.05] px-4 py-3 text-sm text-zinc-300">
                    <ScanEye className="mt-0.5 h-4 w-4 flex-none text-brand-300" aria-hidden />
                    <p>
                        A seller shared this inspection with you. Ask the agent anything about it below, or open a dispute if the device you receive doesn't match.
                    </p>
                </div>
            )}

            <header className="flex animate-fade-up flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-0">
                    <p className="eyebrow">
                        Inspection #{report.id}
                        {report.created_at && ` · ${formatDate(report.created_at)}`}
                    </p>
                    <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">{device?.display_name || 'Device inspection'}</h1>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <GradeBadge grade={condition.grade} label={condition.grade_label} />
                        {report.authenticity && <AuthBadge status={report.authenticity.status} />}
                        {device && <span className="badge-neutral">{categoryLabel(device.category)}</span>}
                    </div>
                </div>
                {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
            </header>

            {report.legacy && (
                <div className="mt-6 flex gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 text-sm text-zinc-400">
                    <Info className="h-5 w-5 flex-none text-zinc-500" aria-hidden />
                    This report was created with an earlier version of TrustLens. Run a new inspection to get the full condition, pricing and authenticity breakdown.
                </div>
            )}

            {/* Agent verdict */}
            <section className="relative mt-6 animate-fade-up overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-ink-850 via-ink-900 to-ink-900 p-5 sm:p-7" aria-labelledby="verdict-title">
                <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-brand-400/10 blur-3xl" aria-hidden />
                <div className="relative grid items-center gap-6 md:grid-cols-[auto_minmax(0,1fr)_auto]">
                    <GradeRing grade={condition.grade} label={condition.grade_label} />
                    <div className="min-w-0">
                        <p id="verdict-title" className="eyebrow text-brand-300/80">
                            Agent verdict
                        </p>
                        <p className="mt-1.5 text-lg font-semibold text-zinc-50">{exp.headline || condition.summary}</p>
                        {exp.daily_use && (
                            <div className={`mt-3 flex gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${usability.cls}`}>
                                <usability.Icon className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
                                <p>
                                    <span className="font-semibold">Daily use: </span>
                                    {exp.daily_use}
                                </p>
                            </div>
                        )}
                    </div>
                    <div className="border-t border-white/[0.06] pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0 md:text-right">
                        <p className="eyebrow">Fair price today</p>
                        <p className="mt-1 text-3xl font-bold tracking-tight text-zinc-50">{inr(valuation.recommended_price)}</p>
                        {range && (
                            <p className="mt-0.5 text-sm text-zinc-400">
                                {inr(range.low)} – {inr(range.high)}
                            </p>
                        )}
                    </div>
                </div>
            </section>

            <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
                <div className="min-w-0 space-y-6">
                    <section className="card p-4 sm:p-5" aria-labelledby="photos-title">
                        <h2 id="photos-title" className="sr-only">
                            Photos
                        </h2>
                        <DetectionViewer images={report.images} detections={condition.detections} />
                    </section>

                    <section className="card p-5 sm:p-6" aria-labelledby="findings-title">
                        <h2 id="findings-title" className="section-title">
                            What the agent found
                        </h2>
                        <div className="mt-4">
                            <Findings detections={condition.detections} />
                        </div>
                        {report.disclosure && (
                            <p
                                className={`mt-5 rounded-xl px-3.5 py-2.5 text-sm ${
                                    report.disclosure.accurate ? 'bg-emerald-400/[0.07] text-emerald-200' : 'bg-amber-400/[0.07] text-amber-200'
                                }`}
                            >
                                Seller described it as “{titleCase(report.disclosure.declared_condition)}”. {report.disclosure.message}
                            </p>
                        )}
                        {exp.limitations && <p className="mt-4 text-xs text-zinc-500">{exp.limitations}</p>}
                        {report.legacy && exp.text && <p className="mt-4 text-sm text-zinc-400">{exp.text}</p>}
                    </section>

                    {report.authenticity && <AuthenticityPanel authenticity={report.authenticity} />}

                    {!report.legacy && (
                        <section className="card p-5 sm:p-6" aria-labelledby="trace-title">
                            <h2 id="trace-title" className="section-title flex items-center gap-2">
                                <Workflow className="h-4 w-4 text-brand-300" aria-hidden /> Agent trace
                            </h2>
                            <p className="mt-1 text-sm text-zinc-500">What the agent did to reach this verdict.</p>
                            <div className="mt-5">
                                <AgentTimeline steps={traceSteps(report)} />
                            </div>
                        </section>
                    )}
                </div>

                <aside className="min-w-0 space-y-6">
                    {chat}
                    <PriceCard valuation={valuation} device={device} />
                    {exp.price && <p className="px-1 text-sm leading-relaxed text-zinc-400">{exp.price}</p>}
                    {report.seller && <TrustCard trust={report.seller.trust} sellerName={report.seller.name} />}
                    {disputes}
                </aside>
            </div>
        </div>
    )
}
