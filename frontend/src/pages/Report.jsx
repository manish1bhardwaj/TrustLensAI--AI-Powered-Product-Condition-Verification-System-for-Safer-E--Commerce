import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ExternalLink, Link2, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import ChatPanel from '../components/ChatPanel'
import DisputePanel from '../components/DisputePanel'
import ReportView from '../components/ReportView'
import Spinner from '../components/Spinner'
import { api } from '../lib/api'

export default function Report() {
    const { id } = useParams()
    const navigate = useNavigate()
    const [report, setReport] = useState(null)
    const [error, setError] = useState(null)

    useEffect(() => {
        const ctrl = new AbortController()
        api(`/reports/${id}`, { signal: ctrl.signal })
            .then(setReport)
            .catch((err) => err.name !== 'AbortError' && setError(err))
        return () => ctrl.abort()
    }, [id])

    if (error) {
        return (
            <div className="container-page py-24 text-center">
                <h1 className="text-xl font-semibold text-slate-900">{error.status === 404 ? 'Report not found' : 'Could not load report'}</h1>
                <p className="mt-2 text-slate-600">{error.message}</p>
                <Link to="/dashboard" className="btn-primary mt-6">
                    Back to dashboard
                </Link>
            </div>
        )
    }
    if (!report) return <Spinner className="py-24" label="Loading report…" />

    const shareUrl = report.public_id ? `${window.location.origin}/r/${report.public_id}` : null

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl)
            toast.success('Share link copied')
        } catch {
            toast.error('Could not copy. Open the buyer view and copy its address.')
        }
    }

    const remove = async () => {
        if (!window.confirm('Delete this inspection report? Buyers with the link will no longer see it.')) return
        try {
            await api(`/reports/${id}`, { method: 'DELETE' })
            toast.success('Report deleted')
            navigate('/dashboard')
        } catch (err) {
            toast.error(err.message)
        }
    }

    const actions = (
        <>
            {shareUrl && (
                <>
                    <button type="button" className="btn-secondary" onClick={copyLink}>
                        <Link2 className="h-4 w-4" aria-hidden /> Copy buyer link
                    </button>
                    <a className="btn-ghost" href={shareUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-4 w-4" aria-hidden /> Buyer view
                    </a>
                </>
            )}
            <button type="button" className="btn-danger" onClick={remove}>
                <Trash2 className="h-4 w-4" aria-hidden /> Delete
            </button>
        </>
    )

    return (
        <ReportView
            report={report}
            actions={actions}
            chat={<ChatPanel endpoint={`/reports/${id}/chat`} />}
            disputes={!report.legacy && <DisputePanel isOwner disputes={report.disputes || []} />}
        />
    )
}
