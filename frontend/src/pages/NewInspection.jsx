import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, CircleCheck, Circle, FileText, Info, Search, Sparkles, Terminal, Zap } from 'lucide-react'
import toast from 'react-hot-toast'
import AgentTimeline from '../components/AgentTimeline'
import DeviceSearch from '../components/DeviceSearch'
import PhotoPicker from '../components/PhotoPicker'
import { api } from '../lib/api'
import { CATEGORIES, DECLARED_CONDITIONS, inr, PHOTO_TIPS } from '../lib/format'

const THIS_YEAR = new Date().getFullYear()
const EMPTY_MANUAL = { brand: '', model: '', category: 'smartphone', release_year: '', launch_price: '' }
const STEP_MS = 2600 // pacing of the server-side stages in the run panel

const MODES = [
    { value: 'auto', label: 'Auto-identify', Icon: Sparkles, hint: 'Agent reads the model from the photos' },
    { value: 'catalog', label: 'Search catalog', Icon: Search, hint: 'Pick the exact model' },
    { value: 'manual', label: 'Enter manually', Icon: FileText, hint: 'Any device, any age' },
]

function planFor(mode) {
    return [
        { key: 'upload', title: 'Upload photos', detail: 'Originals keep camera metadata for fraud checks' },
        {
            key: 'identify',
            title: mode === 'auto' ? 'Identify the device from the photos' : 'Confirm the device in the photos',
            detail: 'Brand, model, launch year and launch price',
        },
        { key: 'scan', title: 'Scan every photo for damage', detail: 'Cracks, scratches, dents, stains, screen faults, broken parts' },
        { key: 'verify', title: 'Check the photos are genuine', detail: 'Reuse, editing traces, photos of screens, camera metadata' },
        { key: 'price', title: 'Work out a fair price', detail: 'Age, software support and repair costs' },
        { key: 'report', title: 'Write the report', detail: 'Plain-language summary and a buyer link' },
    ]
}
const LAST = planFor('auto').length - 1

function Section({ n, title, hint, done, children }) {
    return (
        <section className="card animate-fade-up p-5 sm:p-6" aria-labelledby={`step-${n}`}>
            <div className="flex items-start gap-3">
                <span
                    className={`flex h-7 w-7 flex-none items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                        done ? 'bg-brand-400 text-ink-950' : 'bg-white/[0.05] text-zinc-300 ring-1 ring-white/10'
                    }`}
                >
                    {done ? <Check className="h-4 w-4" strokeWidth={3} aria-label="Done" /> : n}
                </span>
                <div>
                    <h2 id={`step-${n}`} className="font-semibold text-zinc-50">
                        {title}
                    </h2>
                    {hint && <p className="mt-0.5 text-sm text-zinc-400">{hint}</p>}
                </div>
            </div>
            <div className="mt-5">{children}</div>
        </section>
    )
}

function Requirement({ ok, label, value }) {
    return (
        <li className="flex items-start gap-2.5 text-sm">
            {ok ? <CircleCheck className="mt-0.5 h-4 w-4 flex-none text-brand-300" aria-label="Ready" /> : <Circle className="mt-0.5 h-4 w-4 flex-none text-zinc-600" aria-label="Missing" />}
            <span className="text-zinc-400">
                {label}: <span className={ok ? 'text-zinc-100' : 'text-zinc-500'}>{value}</span>
            </span>
        </li>
    )
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

export default function NewInspection() {
    const navigate = useNavigate()
    const [mode, setMode] = useState('auto')
    const [device, setDevice] = useState(null)
    const [manual, setManual] = useState(EMPTY_MANUAL)
    const [variantPrice, setVariantPrice] = useState('')
    const [estimate, setEstimate] = useState(null)
    const [files, setFiles] = useState([])
    const [declared, setDeclared] = useState('')
    const [notes, setNotes] = useState('')
    const [marketPrice, setMarketPrice] = useState('')
    const [run, setRun] = useState({ status: 'idle', step: 0, failedStep: null, error: null })
    const [elapsed, setElapsed] = useState(0)
    const [log, setLog] = useState([])
    const startedAt = useRef(0)

    const manualYear = Number(manual.release_year)
    const manualPrice = Number(manual.launch_price)
    const manualValid = Boolean(manual.brand.trim() && manual.model.trim() && manualYear >= 1995 && manualYear <= THIS_YEAR && manualPrice >= 500)
    const deviceReady = mode === 'auto' || (mode === 'catalog' ? Boolean(device) : manualValid)
    const category = mode === 'catalog' ? device?.category : mode === 'manual' ? manual.category : 'auto'
    const busy = run.status === 'running' || run.status === 'done'

    // Live "what is it worth today in mint condition" preview (catalog / manual only).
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

    // The server runs identification → report in one pass; step through those stages while it works.
    useEffect(() => {
        if (run.status !== 'running' || run.step < 1 || run.step >= LAST) return
        const t = setTimeout(() => setRun((r) => (r.status === 'running' ? { ...r, step: Math.min(r.step + 1, LAST) } : r)), STEP_MS)
        return () => clearTimeout(t)
    }, [run.status, run.step])

    useEffect(() => {
        if (run.status !== 'running') return
        const title = planFor(mode)[run.step].title
        setLog((l) => [...l, { t: clock(Math.floor((Date.now() - startedAt.current) / 1000)), text: `${title}…` }])
    }, [run.status, run.step, mode])

    useEffect(() => {
        if (run.status !== 'running') return
        const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 500)
        return () => clearInterval(t)
    }, [run.status])

    const pushLog = (text, tone) => setLog((l) => [...l, { t: clock(Math.floor((Date.now() - startedAt.current) / 1000)), text, tone }])

    const submit = async (e) => {
        e.preventDefault()
        if (!files.length) return toast.error('Add at least one photo')
        if (!deviceReady) return toast.error(mode === 'catalog' ? 'Pick the device from the catalog' : 'Fill in the device details')

        startedAt.current = Date.now()
        setLog([])
        setElapsed(0)
        setRun({ status: 'running', step: 0, failedStep: null, error: null })
        let uploaded = false
        try {
            const form = new FormData()
            files.forEach((f) => form.append('files', f))
            const { images } = await api('/uploads', { method: 'POST', form })
            uploaded = true
            setRun((r) => ({ ...r, step: 1 }))

            const body = {
                image_keys: images.map((i) => i.key),
                declared_condition: declared || undefined,
                notes: notes.trim() || undefined,
                market_price: Number(marketPrice) || undefined,
            }
            if (mode === 'catalog') {
                body.catalog_id = device.id
                if (Number(variantPrice)) body.launch_price = Number(variantPrice)
            } else if (mode === 'manual') {
                Object.assign(body, {
                    brand: manual.brand.trim(),
                    model: manual.model.trim(),
                    category: manual.category,
                    release_year: manualYear,
                    launch_price: manualPrice,
                })
            }
            const report = await api('/inspections', { method: 'POST', body })
            setRun({ status: 'done', step: LAST, failedStep: null, error: null })
            pushLog(`Report #${report.id} ready`, 'ok')
            toast.success('Inspection complete')
            setTimeout(() => navigate(`/reports/${report.id}`), 700)
        } catch (err) {
            const unidentified = err.code === 'device_unidentified'
            setRun((r) => ({
                status: 'error',
                step: r.step,
                failedStep: !uploaded ? 0 : unidentified ? 1 : r.step,
                error: unidentified ? `${err.message} Pick the model from the catalog and run again.` : err.message,
            }))
            pushLog(err.message, 'error')
            if (unidentified) setMode('catalog')
        }
    }

    const plan = planFor(mode).map((s, i) => {
        let status = 'pending'
        if (run.status === 'done') status = 'done'
        else if (run.status === 'running') status = i < run.step ? 'done' : i === run.step ? 'running' : 'pending'
        else if (run.status === 'error') status = i < run.failedStep ? 'done' : i === run.failedStep ? 'error' : 'pending'
        if (i === 0 && files.length && run.status === 'idle') return { ...s, status, detail: `${files.length} photo${files.length === 1 ? '' : 's'} ready` }
        return { ...s, status }
    })

    const deviceValue =
        mode === 'auto' ? 'Agent will identify it' : mode === 'catalog' ? device?.display_name || 'Pick from the catalog' : manualValid ? `${manual.brand} ${manual.model}` : 'Brand, model, year and price'
    const ready = files.length > 0 && deviceReady
    const chip =
        run.status === 'running'
            ? { text: `Running · ${clock(elapsed)}`, cls: 'bg-brand-400/10 text-brand-300 ring-brand-400/30' }
            : run.status === 'done'
              ? { text: 'Complete', cls: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30' }
              : run.status === 'error'
                ? { text: 'Stopped', cls: 'bg-rose-400/10 text-rose-300 ring-rose-400/30' }
                : ready
                  ? { text: 'Ready', cls: 'bg-brand-400/10 text-brand-300 ring-brand-400/30' }
                  : { text: 'Waiting for input', cls: 'bg-white/[0.05] text-zinc-400 ring-white/10' }
    const setM = (key) => (e) => setManual((m) => ({ ...m, [key]: e.target.value }))

    return (
        <div className="container-page py-8 lg:py-10">
            <header className="animate-fade-up">
                <p className="eyebrow flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-brand-300" aria-hidden /> New agent run
                </p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">Inspect a device</h1>
                <p className="mt-1.5 max-w-2xl text-sm text-zinc-400">
                    Give the agent photos and it identifies the device, grades the damage, checks the photos are genuine and prices it. Usually 10–30 seconds.
                </p>
            </header>

            <form onSubmit={submit} className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                <fieldset disabled={busy} className="min-w-0 space-y-5">
                    <legend className="sr-only">Inspection details</legend>

                    <Section n={1} title="Photos" hint={PHOTO_TIPS[category] || PHOTO_TIPS.auto} done={files.length > 0}>
                        <PhotoPicker files={files} onChange={setFiles} disabled={busy} />
                    </Section>

                    <Section n={2} title="Which device is it?" hint="The launch year and price are what make older devices priced correctly." done={deviceReady && files.length > 0}>
                        <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="How to identify the device">
                            {MODES.map(({ value, label, Icon, hint }) => {
                                const active = mode === value
                                return (
                                    <button
                                        key={value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        onClick={() => setMode(value)}
                                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                                            active ? 'border-brand-400/50 bg-brand-400/[0.07] ring-1 ring-brand-400/30' : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
                                        }`}
                                    >
                                        <Icon className={`mt-0.5 h-4 w-4 flex-none ${active ? 'text-brand-300' : 'text-zinc-500'}`} aria-hidden />
                                        <span>
                                            <span className="block text-sm font-semibold text-zinc-100">{label}</span>
                                            <span className="block text-xs text-zinc-500">{hint}</span>
                                        </span>
                                    </button>
                                )
                            })}
                        </div>

                        <div className="mt-5">
                            {mode === 'auto' && (
                                <div className="flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-sm text-zinc-400">
                                    <Sparkles className="mt-0.5 h-4 w-4 flex-none text-brand-300" aria-hidden />
                                    <p>
                                        The agent recognises the brand and model from logos, camera layout and ports, then looks up its launch year and price. If it can't
                                        tell, it stops and asks you to pick the model. For a specific storage variant, search the catalog instead.
                                    </p>
                                </div>
                            )}

                            {mode === 'catalog' && (
                                <div className="space-y-4">
                                    <DeviceSearch selected={device} onSelect={setDevice} />
                                    {device && (
                                        <div>
                                            <label htmlFor="variant-price" className="label">
                                                Launch price of this variant <span className="font-normal text-zinc-500">(optional)</span>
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
                                            <p className="hint">Only if it's a higher-storage model. The base model price is used otherwise.</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {mode === 'manual' && (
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
                                        <p className="hint">The price when it was new, not what you'd like to sell it for. The agent works out today's value.</p>
                                    </div>
                                </div>
                            )}

                            {estimate && mode !== 'auto' && (
                                <div className="mt-4 flex gap-3 rounded-xl border border-brand-400/20 bg-brand-400/[0.06] p-3.5 text-sm text-brand-100">
                                    <Info className="mt-0.5 h-4 w-4 flex-none text-brand-300" aria-hidden />
                                    <p>
                                        In mint condition this {estimate.age_years}-year-old model sells for about <strong className="text-white">{inr(estimate.mint_value)}</strong> today
                                        {estimate.years_unsupported > 0 && ', as it no longer gets regular software updates'}. Damage found in the photos is deducted from this.
                                    </p>
                                </div>
                            )}
                        </div>
                    </Section>

                    <Section n={3} title="How would you describe its condition?" hint="Optional. The agent checks your description against the photos; accurate descriptions raise your trust score." done={Boolean(declared)}>
                        <fieldset>
                            <legend className="sr-only">Declared condition</legend>
                            <div className="grid gap-2 sm:grid-cols-5">
                                {DECLARED_CONDITIONS.map((c) => (
                                    <label
                                        key={c.value}
                                        className={`cursor-pointer rounded-xl border p-3 text-sm transition-colors ${
                                            declared === c.value ? 'border-brand-400/50 bg-brand-400/[0.07] ring-1 ring-brand-400/30' : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
                                        }`}
                                    >
                                        <input type="radio" name="declared" value={c.value} checked={declared === c.value} onChange={() => setDeclared(c.value)} className="sr-only" />
                                        <span className="block font-semibold text-zinc-100">{c.label}</span>
                                        <span className="text-xs text-zinc-500">{c.hint}</span>
                                    </label>
                                ))}
                            </div>
                        </fieldset>
                        <details className="mt-4">
                            <summary className="cursor-pointer text-sm font-medium text-brand-300 hover:text-brand-200">More options</summary>
                            <div className="mt-3 grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="market-price" className="label">Known market price, mint condition (₹)</label>
                                    <input id="market-price" type="number" inputMode="numeric" min={1} className="input" value={marketPrice} onChange={(e) => setMarketPrice(e.target.value)} />
                                    <p className="hint">Use if you have a reliable current price; otherwise the agent estimates it.</p>
                                </div>
                                <div>
                                    <label htmlFor="notes" className="label">Private notes</label>
                                    <textarea id="notes" className="input min-h-[42px]" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
                                    <p className="hint">Only you can see these.</p>
                                </div>
                            </div>
                        </details>
                    </Section>
                </fieldset>

                {/* Agent panel: plan before the run, live progress during it. */}
                <aside className="card overflow-hidden lg:sticky lg:top-6" aria-label="Inspection agent" aria-live="polite">
                    <div className="relative border-b border-white/[0.06] px-5 py-4">
                        {run.status === 'running' && (
                            <span className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-300 to-transparent" aria-hidden />
                        )}
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-300 to-cyan-500 text-ink-950">
                                    <Zap className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                                </span>
                                <div>
                                    <p className="text-sm font-semibold text-zinc-50">Inspection agent</p>
                                    <p className="text-xs text-zinc-500">{run.status === 'idle' ? 'Plan' : 'Run'}</p>
                                </div>
                            </div>
                            <span className={`badge ${chip.cls}`}>{chip.text}</span>
                        </div>
                    </div>

                    <div className="space-y-5 px-5 py-5">
                        {run.status === 'idle' && (
                            <ul className="space-y-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                                <Requirement ok={files.length > 0} label="Photos" value={files.length ? `${files.length} added` : 'Add at least one'} />
                                <Requirement ok={deviceReady} label="Device" value={deviceValue} />
                                <Requirement ok={Boolean(declared)} label="Your description" value={declared ? DECLARED_CONDITIONS.find((c) => c.value === declared).label : 'Optional'} />
                            </ul>
                        )}

                        <AgentTimeline steps={plan} />

                        {run.status === 'error' && (
                            <p role="alert" className="rounded-xl border border-rose-400/25 bg-rose-400/[0.07] px-3.5 py-3 text-sm text-rose-200">
                                {run.error}
                            </p>
                        )}

                        {log.length > 0 && (
                            <div className="rounded-xl border border-white/[0.06] bg-ink-950/70 p-3 font-mono text-[11px] leading-relaxed">
                                <p className="mb-1.5 flex items-center gap-1.5 text-zinc-500">
                                    <Terminal className="h-3 w-3" aria-hidden /> agent log
                                </p>
                                {log.slice(-6).map((l, i) => (
                                    <p key={i} className={l.tone === 'error' ? 'text-rose-300' : l.tone === 'ok' ? 'text-brand-300' : 'text-zinc-400'}>
                                        <span className="text-zinc-600">{l.t}</span> {l.text}
                                    </p>
                                ))}
                                {run.status === 'running' && <span className="inline-block h-3 w-1.5 animate-blink bg-brand-300 align-middle" aria-hidden />}
                            </div>
                        )}
                        {run.status === 'running' && run.step >= 1 && (
                            <p className="text-[11px] text-zinc-500">The server runs these stages in a single pass; progress shown is approximate.</p>
                        )}
                    </div>

                    <div className="flex items-center gap-2 border-t border-white/[0.06] px-5 py-4">
                        <button type="button" className="btn-ghost" onClick={() => navigate(-1)} disabled={busy}>
                            Cancel
                        </button>
                        <button type="submit" className="btn-primary flex-1" disabled={busy || !ready}>
                            <Zap className="h-4 w-4" aria-hidden />
                            {run.status === 'running' ? 'Agent working…' : run.status === 'done' ? 'Opening report…' : run.status === 'error' ? 'Run again' : 'Run inspection'}
                        </button>
                    </div>
                </aside>
            </form>
        </div>
    )
}
