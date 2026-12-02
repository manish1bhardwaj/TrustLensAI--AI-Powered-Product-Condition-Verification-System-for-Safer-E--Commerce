import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ChatPanel from '../components/ChatPanel'
import DisputePanel from '../components/DisputePanel'
import ReportView from '../components/ReportView'
import Spinner from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

// Buyer-facing, shareable report (no login required to view or ask questions).
export default function PublicReport() {
    const { publicId } = useParams()
    const { user } = useAuth()
    const [report, setReport] = useState(null)
    const [error, setError] = useState(null)

    useEffect(() => {
        const ctrl = new AbortController()
        api(`/public/reports/${publicId}`, { auth: false, signal: ctrl.signal })
            .then(setReport)
            .catch((err) => err.name !== 'AbortError' && setError(err))
        return () => ctrl.abort()
    }, [publicId])

    if (error) {
        return (
            <div className="container-page py-24 text-center">
                <h1 className="text-xl font-semibold text-zinc-50">This report isn't available</h1>
                <p className="mt-2 text-zinc-400">The link may be wrong, or the seller deleted the report.</p>
                <Link to="/" className="btn-primary mt-6">
                    Go to TrustLens
                </Link>
            </div>
        )
    }
    if (!report) return <Spinner className="py-24" label="Loading report…" />

    return (
        <ReportView
            report={report}
            publicView
            chat={<ChatPanel endpoint={`/public/reports/${publicId}/chat`} auth={false} />}
            disputes={!report.legacy && <DisputePanel publicId={publicId} user={user} isOwner={false} />}
        />
    )
}
