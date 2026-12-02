import { Link } from 'react-router-dom'
import { ScanEye } from 'lucide-react'

export default function NotFound() {
    return (
        <div className="container-page flex flex-col items-center py-28 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.04] text-zinc-500 ring-1 ring-white/10">
                <ScanEye className="h-6 w-6" aria-hidden />
            </span>
            <p className="mt-6 font-mono text-sm text-brand-300">404</p>
            <h1 className="mt-2 text-2xl font-semibold text-zinc-50">Nothing to inspect here</h1>
            <p className="mt-2 text-zinc-400">The link may be broken or the report may have been deleted.</p>
            <Link to="/" className="btn-primary mt-8">
                Go home
            </Link>
        </div>
    )
}
