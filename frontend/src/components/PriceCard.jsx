import { inr } from '../lib/format'

const AMOUNT_STYLE = {
    base: 'text-slate-900',
    subtotal: 'font-semibold text-slate-900',
    deduction: 'text-rose-700',
    adjustment: 'text-emerald-700',
}

export default function PriceCard({ valuation, device }) {
    const range = valuation.price_range
    return (
        <section className="card p-5" aria-labelledby="price-title">
            <h2 id="price-title" className="text-sm font-medium text-slate-500">
                Fair price today
            </h2>
            <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{inr(valuation.recommended_price)}</p>
            {range && (
                <p className="mt-1 text-sm text-slate-600">
                    Fair range {inr(range.low)} – {inr(range.high)}
                </p>
            )}
            {device && (
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    {device.release_year} model · {valuation.age_years} year{valuation.age_years === 1 ? '' : 's'} old
                    {valuation.years_unsupported > 0 && ' · past software-update period'}
                    {device.source === 'ai_estimate' && ' · launch details estimated by AI'}
                    {device.source === 'seller_provided' && ' · launch details provided by seller'}
                </p>
            )}

            {valuation.breakdown?.length > 0 && (
                <details className="group mt-4" open>
                    <summary className="cursor-pointer select-none text-sm font-medium text-brand-700">How we calculated this</summary>
                    <table className="mt-3 w-full text-sm">
                        <tbody className="divide-y divide-slate-100">
                            {valuation.breakdown.map((row, i) => (
                                <tr key={i}>
                                    <td className="py-2 pr-3 text-slate-600">{row.label}</td>
                                    <td className={`py-2 text-right tabular-nums ${AMOUNT_STYLE[row.kind] || ''}`}>
                                        {row.kind === 'deduction' ? `−${inr(Math.abs(row.amount))}` : inr(row.amount)}
                                    </td>
                                </tr>
                            ))}
                            <tr>
                                <td className="py-2 pr-3 font-semibold text-slate-900">Recommended price</td>
                                <td className="py-2 text-right font-semibold tabular-nums text-slate-900">{inr(valuation.recommended_price)}</td>
                            </tr>
                        </tbody>
                    </table>
                </details>
            )}
        </section>
    )
}
