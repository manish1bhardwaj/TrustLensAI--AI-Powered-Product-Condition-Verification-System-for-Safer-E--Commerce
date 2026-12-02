import { IndianRupee } from 'lucide-react'
import { inr } from '../lib/format'

const AMOUNT_STYLE = {
    base: 'text-zinc-200',
    subtotal: 'font-semibold text-zinc-50',
    deduction: 'text-rose-300',
    adjustment: 'text-emerald-300',
}

export default function PriceCard({ valuation, device }) {
    return (
        <section className="card p-5" aria-labelledby="price-title">
            <h2 id="price-title" className="section-title flex items-center gap-2">
                <IndianRupee className="h-4 w-4 text-brand-300" aria-hidden /> How the price was worked out
            </h2>
            {device && (
                <p className="mt-3 rounded-xl bg-white/[0.03] px-3 py-2 text-xs text-zinc-400">
                    {device.release_year} model · {valuation.age_years} year{valuation.age_years === 1 ? '' : 's'} old
                    {valuation.years_unsupported > 0 && ' · past software-update period'}
                    {device.source === 'ai_estimate' && ' · launch details estimated by AI'}
                    {device.source === 'seller_provided' && ' · launch details provided by seller'}
                </p>
            )}

            {valuation.breakdown?.length > 0 ? (
                <table className="mt-3 w-full text-sm">
                    <tbody className="divide-y divide-white/[0.06]">
                        {valuation.breakdown.map((row, i) => (
                            <tr key={i}>
                                <td className="py-2 pr-3 text-zinc-400">{row.label}</td>
                                <td className={`py-2 text-right tabular-nums ${AMOUNT_STYLE[row.kind] || 'text-zinc-200'}`}>
                                    {row.kind === 'deduction' ? `−${inr(Math.abs(row.amount))}` : inr(row.amount)}
                                </td>
                            </tr>
                        ))}
                        <tr>
                            <td className="pt-3 pr-3 font-semibold text-zinc-50">Recommended price</td>
                            <td className="pt-3 text-right text-base font-bold tabular-nums text-brand-300">{inr(valuation.recommended_price)}</td>
                        </tr>
                    </tbody>
                </table>
            ) : (
                <p className="mt-3 text-sm text-zinc-400">
                    Recommended price: <span className="font-semibold text-zinc-100">{inr(valuation.recommended_price)}</span>
                </p>
            )}
        </section>
    )
}
