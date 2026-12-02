import { CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { categoryLabel, DETECTION_COLORS, formatDate, titleCase } from '../lib/format'
import AuthenticityPanel from './AuthenticityPanel'
import { AuthBadge, GradeBadge } from './Badges'
import DetectionViewer from './DetectionViewer'
import PriceCard from './PriceCard'
import TrustCard from './TrustCard'

const USABILITY = {
    none: { Icon: CircleCheck, cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
    low: { Icon: CircleCheck, cls: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
    medium: { Icon: TriangleAlert, cls: 'border-amber-200 bg-amber-50 text-amber-900' },
    high: { Icon: TriangleAlert, cls: 'border-rose-200 bg-rose-50 text-rose-800' },
}

function Findings({ detections }) {
    const damage = detections.filter((d) => d.impact !== 'none')
    if (!damage.length) return <p className="text-sm text-slate-600">No cracks, scratches, dents or stains were found.</p>
    return (
        <ul className="space-y-3">
            {damage.map((d, i) => {
                const c = DETECTION_COLORS[d.label] || DETECTION_COLORS.scratch
                return (
                    <li key={i} className="flex gap-3 text-sm">
                        <span className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${c.dot}`} aria-hidden />
                        <div>
                            <span className="font-medium text-slate-900">{titleCase(d.label)}</span>
                            <span className="text-slate-400"> · Photo {d.image_index + 1}</span>
                            {d.impact === 'functional_risk' ? (
                                <span className="badge ml-2 bg-rose-50 text-rose-700 ring-rose-600/20">May affect use</span>
                            ) : (
                                <span className="badge ml-2 bg-slate-100 text-slate-600 ring-slate-500/20">Cosmetic</span>
                            )}
                            <p className="text-slate-600">{d.note}</p>
                        </div>
                    </li>
                )
            })}
        </ul>
    )
}

export default function ReportView({ report, actions, chat, disputes }) {
    const { device, condition, valuation, explanation: exp } = report
    const usability = USABILITY[exp.usability_level] || USABILITY.low

    return (
        <div className="container-page py-8">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <p className="text-sm text-slate-500">
                        Inspection #{report.id} · {formatDate(report.created_at)}
                    </p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{device?.display_name || 'Device inspection'}</h1>
                    <div className="mt-3 flex flex-wrap gap-2">
                        <GradeBadge grade={condition.grade} label={condition.grade_label} />
                        {report.authenticity && <AuthBadge status={report.authenticity.status} />}
                        {device && <span className="badge bg-slate-100 text-slate-700 ring-slate-500/20">{categoryLabel(device.category)}</span>}
                    </div>
                </div>
                {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
            </header>

            {report.legacy && (
                <div className="mt-6 flex gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-600">
                    <Info className="h-5 w-5 flex-none text-slate-400" aria-hidden />
                    This report was created with an earlier version of TrustLens. Run a new inspection to get the full condition, pricing and authenticity breakdown.
                </div>
            )}

            <div className="mt-6 grid gap-6 lg:grid-cols-5">
                <div className="space-y-6 lg:col-span-3">
                    <section className="card p-5" aria-labelledby="photos-title">
                        <h2 id="photos-title" className="sr-only">
                            Photos
                        </h2>
                        <DetectionViewer images={report.images} detections={condition.detections} />
                    </section>

                    <section className="card p-5" aria-labelledby="condition-title">
                        <h2 id="condition-title" className="section-title">
                            Condition in plain words
                        </h2>
                        {exp.headline && <p className="mt-1 font-medium text-slate-800">{exp.headline}</p>}
                        {exp.daily_use && (
                            <div className={`mt-4 flex gap-3 rounded-lg border p-3 text-sm ${usability.cls}`}>
                                <usability.Icon className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
                                <p>
                                    <span className="font-semibold">Daily use: </span>
                                    {exp.daily_use}
                                </p>
                            </div>
                        )}
                        <h3 className="mt-5 text-sm font-semibold text-slate-900">What we found</h3>
                        <div className="mt-2">
                            <Findings detections={condition.detections} />
                        </div>
                        {report.disclosure && (
                            <p
                                className={`mt-4 rounded-lg px-3 py-2 text-sm ${report.disclosure.accurate ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}
                            >
                                Seller described it as “{titleCase(report.disclosure.declared_condition)}”. {report.disclosure.message}
                            </p>
                        )}
                        {exp.limitations && <p className="mt-4 text-xs text-slate-500">{exp.limitations}</p>}
                        {report.legacy && exp.text && <p className="mt-4 text-sm text-slate-600">{exp.text}</p>}
                    </section>

                    {report.authenticity && <AuthenticityPanel authenticity={report.authenticity} />}
                </div>

                <aside className="space-y-6 lg:col-span-2">
                    <PriceCard valuation={valuation} device={device} />
                    {exp.price && <p className="px-1 text-sm text-slate-600">{exp.price}</p>}
                    {report.seller && <TrustCard trust={report.seller.trust} sellerName={report.seller.name} />}
                    {chat}
                    {disputes}
                </aside>
            </div>
        </div>
    )
}
