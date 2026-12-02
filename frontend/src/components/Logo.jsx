import { ShieldCheck } from 'lucide-react'

export default function Logo() {
    return (
        <span className="flex items-center gap-2 font-bold tracking-tight text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
                <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            TrustLens <span className="text-brand-700">AI</span>
        </span>
    )
}
