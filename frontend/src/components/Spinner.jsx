import { LoaderCircle } from 'lucide-react'

export default function Spinner({ label = 'Loading…', className = '' }) {
    return (
        <div role="status" className={`flex items-center justify-center gap-2 text-sm text-slate-500 ${className}`}>
            <LoaderCircle className="h-5 w-5 animate-spin text-brand-700" aria-hidden />
            <span>{label}</span>
        </div>
    )
}
