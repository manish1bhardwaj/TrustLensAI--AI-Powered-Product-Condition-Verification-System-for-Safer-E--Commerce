import { Link } from 'react-router-dom'

export default function NotFound() {
    return (
        <div className="container-page py-24 text-center">
            <p className="text-sm font-semibold text-brand-700">404</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">Page not found</h1>
            <p className="mt-2 text-slate-600">The link may be broken or the report may have been deleted.</p>
            <Link to="/" className="btn-primary mt-6">
                Go home
            </Link>
        </div>
    )
}
