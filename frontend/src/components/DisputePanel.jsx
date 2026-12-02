import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Gavel } from 'lucide-react'
import toast from 'react-hot-toast'
import { api } from '../lib/api'
import { formatDate, inr } from '../lib/format'
import PhotoPicker from './PhotoPicker'

const VERDICT = {
    supported: { label: 'Claim supported', style: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
    partially_supported: { label: 'Partly supported', style: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
    consistent_with_listing: { label: 'Matches listing', style: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
    inconclusive: { label: 'Inconclusive', style: 'bg-slate-100 text-slate-700 ring-slate-500/20' },
}

export function DisputeResult({ dispute }) {
    const a = dispute.analysis
    const v = VERDICT[dispute.verdict] || VERDICT.inconclusive
    return (
        <article className="rounded-lg border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`badge ${v.style}`}>{v.label}</span>
                <span className="text-xs text-slate-500">{formatDate(dispute.created_at)}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700">
                <span className="font-medium">Buyer's reason:</span> {dispute.reason}
            </p>
            <p className="mt-2 text-sm text-slate-800">{a.summary}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {a.evidence.map((e, i) => (
                    <li key={i}>{e}</li>
                ))}
            </ul>
            <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800">
                Recommendation: {a.recommendation}
                {a.suggested_refund > 0 && <span className="text-slate-500"> ({inr(a.suggested_refund)})</span>}
            </p>
            <p className="mt-2 text-xs text-slate-500">{a.note}</p>
        </article>
    )
}

export default function DisputePanel({ publicId, user, isOwner, disputes = [] }) {
    const [reason, setReason] = useState('')
    const [files, setFiles] = useState([])
    const [busy, setBusy] = useState(false)
    const [result, setResult] = useState(null)

    const submit = async (e) => {
        e.preventDefault()
        if (!files.length) return toast.error('Add at least one photo of the device as received')
        setBusy(true)
        try {
            const form = new FormData()
            files.forEach((f) => form.append('files', f))
            const { images } = await api('/uploads', { method: 'POST', form })
            const dispute = await api(`/public/reports/${publicId}/disputes`, {
                method: 'POST',
                body: { reason, image_keys: images.map((i) => i.key) },
            })
            setResult(dispute)
            toast.success('Dispute analysed')
        } catch (err) {
            toast.error(err.message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <section className="card p-5" aria-labelledby="dispute-title">
            <h2 id="dispute-title" className="section-title flex items-center gap-2">
                <Gavel className="h-4 w-4 text-brand-700" aria-hidden /> Disputes
            </h2>

            {isOwner ? (
                disputes.length ? (
                    <div className="mt-4 space-y-3">
                        {disputes.map((d) => (
                            <DisputeResult key={d.id} dispute={d} />
                        ))}
                    </div>
                ) : (
                    <p className="mt-1 text-sm text-slate-500">No disputes on this listing.</p>
                )
            ) : result ? (
                <div className="mt-4">
                    <DisputeResult dispute={result} />
                </div>
            ) : !user ? (
                <p className="mt-1 text-sm text-slate-600">
                    Received the device and it doesn't match this report?{' '}
                    <Link to="/login" className="font-medium text-brand-700 hover:underline">
                        Log in
                    </Link>{' '}
                    to open a dispute with your photos.
                </p>
            ) : (
                <form onSubmit={submit} className="mt-3 space-y-4">
                    <p className="text-sm text-slate-600">
                        Upload photos of the device as you received it. We compare them with this inspection and produce an evidence report.
                    </p>
                    <div>
                        <label htmlFor="dispute-reason" className="label">
                            What's wrong?
                        </label>
                        <textarea
                            id="dispute-reason"
                            className="input min-h-[80px]"
                            minLength={10}
                            maxLength={1000}
                            required
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="e.g. The screen arrived cracked, but the listing showed no damage."
                        />
                    </div>
                    <PhotoPicker id="dispute-photos" files={files} onChange={setFiles} />
                    <button type="submit" className="btn-primary" disabled={busy}>
                        {busy ? 'Analysing photos…' : 'Open dispute'}
                    </button>
                </form>
            )}
        </section>
    )
}
