import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Info } from 'lucide-react'
import toast from 'react-hot-toast'
import DeviceSearch from '../components/DeviceSearch'
import PhotoPicker from '../components/PhotoPicker'
import { api } from '../lib/api'
import { CATEGORIES, DECLARED_CONDITIONS, inr, PHOTO_TIPS } from '../lib/format'

const THIS_YEAR = new Date().getFullYear()
const EMPTY_MANUAL = { brand: '', model: '', category: 'smartphone', release_year: '', launch_price: '' }

function Step({ n, title, children, hint }) {
    return (
        <section className="card p-5 sm:p-6" aria-labelledby={`step-${n}`}>
            <h2 id={`step-${n}`} className="flex items-center gap-3 font-semibold text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{n}</span>
                {title}
            </h2>
            {hint && <p className="mt-1 pl-10 text-sm text-slate-500">{hint}</p>}
            <div className="mt-4">{children}</div>
        </section>
    )
}

export default function NewInspection() {
    const navigate = useNavigate()
    const [mode, setMode] = useState('catalog')
    const [device, setDevice] = useState(null)
    const [manual, setManual] = useState(EMPTY_MANUAL)
    const [variantPrice, setVariantPrice] = useState('')
    const [estimate, setEstimate] = useState(null)
    const [files, setFiles] = useState([])
    const [declared, setDeclared] = useState('')
    const [notes, setNotes] = useState('')
    const [marketPrice, setMarketPrice] = useState('')
    const [status, setStatus] = useState('idle')

    const manualYear = Number(manual.release_year)
    const manualPrice = Number(manual.launch_price)
    const manualValid = manual.brand.trim() && manual.model.trim() && manualYear >= 1995 && manualYear <= THIS_YEAR && manualPrice >= 500
    const deviceReady = mode === 'catalog' ? Boolean(device) : Boolean(manualValid)
    const category = (mode === 'catalog' ? device?.category : manual.category) || 'smartphone'

    // Live "what is it worth today in mint condition" preview.
    useEffect(() => {
        setEstimate(null)
        let params
        if (mode === 'catalog' && device) {
            params = { launch_price: Number(variantPrice) || device.launch_price, release_year: device.release_year, category: device.category, catalog_id: device.id }
        } else if (mode === 'manual' && manualValid) {
            params = { launch_price: manualPrice, release_year: manualYear, category: manual.category, brand: manual.brand }
        }
        if (!params) return
        const ctrl = new AbortController()
        const t = setTimeout(() => {
            api(`/catalog/estimate?${new URLSearchParams(params)}`, { auth: false, signal: ctrl.signal })
                .then(setEstimate)
                .catch(() => {})
        }, 250)
        return () => {
            clearTimeout(t)
            ctrl.abort()
        }
    }, [mode, device, variantPrice, manualValid, manualPrice, manualYear, manual.category, manual.brand])

    const submit = async (e) => {
        e.preventDefault()
        if (!deviceReady) return toast.error('Choose the device first')
        if (!files.length) return toast.error('Add at least one photo')
        try {
            setStatus('uploading')
            const form = new FormData()
            files.forEach((f) => form.append('files', f))
            const { images } = await api('/uploads', { method: 'POST', form })

            setStatus('analysing')
            const body = {
                image_keys: images.map((i) => i.key),
                declared_condition: declared || undefined,
                notes: notes.trim() || undefined,
                market_price: Number(marketPrice) || undefined,
            }
            if (mode === 'catalog') {
                body.catalog_id = device.id
                if (Number(variantPrice)) body.launch_price = Number(variantPrice)
            } else {
                Object.assign(body, {
                    brand: manual.brand.trim(),
                    model: manual.model.trim(),
                    category: manual.category,
                    release_year: manualYear,
                    launch_price: manualPrice,
                })
            }
            const report = await api('/inspections', { method: 'POST', body })
            toast.success('Inspection complete')
            navigate(`/reports/${report.id}`)
        } catch (err) {
            toast.error(err.message, { duration: 6000 })
            setStatus('idle')
        }
    }

    const busy = status !== 'idle'
    const setM = (key) => (e) => setManual((m) => ({ ...m, [key]: e.target.value }))

    return (
        <form onSubmit={submit} className="container-page max-w-3xl space-y-6 py-8">
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">New inspection</h1>
                <p className="mt-1 text-sm text-slate-500">Takes about a minute. You'll get a condition grade, fair price and a shareable report.</p>
            </div>

            <Step n={1} title="Which device is it?" hint="The launch year and price are what make old devices priced correctly.">
                <div className="mb-4 inline-flex rounded-lg bg-slate-100 p-1 text-sm" role="tablist">
                    {[
                        ['catalog', 'Search catalog'],
                        ['manual', 'Enter details manually'],
                    ].map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            role="tab"
                            aria-selected={mode === value}
                            onClick={() => setMode(value)}
                            className={`rounded-md px-3 py-1.5 font-medium ${mode === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {mode === 'catalog' ? (
                    <div className="space-y-4">
                        <DeviceSearch selected={device} onSelect={setDevice} />
                        {device && (
                            <div>
                                <label htmlFor="variant-price" className="label">
                                    Launch price of this variant <span className="font-normal text-slate-400">(optional)</span>
                                </label>
                                <input
                                    id="variant-price"
                                    type="number"
                                    inputMode="numeric"
                                    min={500}
                                    className="input sm:w-60"
                                    placeholder={String(device.launch_price)}
                                    value={variantPrice}
                                    onChange={(e) => setVariantPrice(e.target.value)}
                                />
                                <p className="hint">Only if it's a higher-storage model. We use the base model price otherwise.</p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="brand" className="label">Brand</label>
                            <input id="brand" className="input" maxLength={60} value={manual.brand} onChange={setM('brand')} placeholder="e.g. Nokia" />
                        </div>
                        <div>
                            <label htmlFor="model" className="label">Model</label>
                            <input id="model" className="input" maxLength={80} value={manual.model} onChange={setM('model')} placeholder="e.g. Lumia 920" />
                        </div>
                        <div>
                            <label htmlFor="category" className="label">Type</label>
                            <select id="category" className="input" value={manual.category} onChange={setM('category')}>
                                {CATEGORIES.map((c) => (
                                    <option key={c.value} value={c.value}>
                                        {c.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="year" className="label">Launch year</label>
                            <input id="year" type="number" inputMode="numeric" min={1995} max={THIS_YEAR} className="input" value={manual.release_year} onChange={setM('release_year')} placeholder="e.g. 2014" />
                        </div>
                        <div className="sm:col-span-2">
                            <label htmlFor="launch-price" className="label">Original launch price (₹)</label>
                            <input id="launch-price" type="number" inputMode="numeric" min={500} className="input sm:w-60" value={manual.launch_price} onChange={setM('launch_price')} placeholder="e.g. 38199" />
                            <p className="hint">The price when it was new, not what you'd like to sell it for. We work out today's value.</p>
                        </div>
                    </div>
                )}

                {estimate && (
                    <div className="mt-4 flex gap-3 rounded-lg bg-brand-50 p-3 text-sm text-brand-900">
                        <Info className="mt-0.5 h-4 w-4 flex-none" aria-hidden />
                        <p>
                            In mint condition this {estimate.age_years}-year-old model sells for about <strong>{inr(estimate.mint_value)}</strong> today
                            {estimate.years_unsupported > 0 && ', as it no longer gets regular software updates'}. Damage found in the photos is deducted from this.
                        </p>
                    </div>
                )}
            </Step>

            <Step n={2} title="Add photos" hint={PHOTO_TIPS[category] || PHOTO_TIPS.smartphone}>
                <PhotoPicker files={files} onChange={setFiles} />
            </Step>

            <Step n={3} title="How would you describe its condition?" hint="Optional. Accurate descriptions raise your seller trust score.">
                <fieldset>
                    <legend className="sr-only">Declared condition</legend>
                    <div className="grid gap-2 sm:grid-cols-5">
                        {DECLARED_CONDITIONS.map((c) => (
                            <label
                                key={c.value}
                                className={`cursor-pointer rounded-lg border p-3 text-sm ${declared === c.value ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600' : 'border-slate-200 hover:border-slate-300'}`}
                            >
                                <input type="radio" name="declared" value={c.value} checked={declared === c.value} onChange={() => setDeclared(c.value)} className="sr-only" />
                                <span className="block font-semibold text-slate-900">{c.label}</span>
                                <span className="text-xs text-slate-500">{c.hint}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
                <details className="mt-4">
                    <summary className="cursor-pointer text-sm font-medium text-brand-700">More options</summary>
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="market-price" className="label">Known market price, mint condition (₹)</label>
                            <input id="market-price" type="number" inputMode="numeric" min={1} className="input" value={marketPrice} onChange={(e) => setMarketPrice(e.target.value)} />
                            <p className="hint">Use if you have a reliable current price; otherwise we estimate it.</p>
                        </div>
                        <div>
                            <label htmlFor="notes" className="label">Private notes</label>
                            <textarea id="notes" className="input min-h-[42px]" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
                            <p className="hint">Only you can see these.</p>
                        </div>
                    </div>
                </details>
            </Step>

            <div className="flex items-center justify-end gap-3">
                <button type="button" className="btn-ghost" onClick={() => navigate(-1)} disabled={busy}>
                    Cancel
                </button>
                <button type="submit" className="btn-primary px-6" disabled={busy || !deviceReady || !files.length}>
                    {status === 'uploading' ? 'Uploading photos…' : status === 'analysing' ? 'Inspecting…' : 'Run inspection'}
                </button>
            </div>
        </form>
    )
}
