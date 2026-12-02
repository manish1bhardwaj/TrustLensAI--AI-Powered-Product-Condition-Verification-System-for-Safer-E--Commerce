import { ScanEye } from 'lucide-react'

export default function Logo({ compact = false }) {
    return (
        <span className="flex items-center gap-2.5 font-semibold tracking-tight text-zinc-50">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-300 to-cyan-500 text-ink-950 shadow-[0_0_24px_-6px_rgba(45,212,191,0.8)]">
                <ScanEye className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />
            </span>
            {!compact && (
                <span>
                    TrustLens <span className="text-brand-300">AI</span>
                </span>
            )}
        </span>
    )
}
