import { useEffect, useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import { api } from '../lib/api'
import { inr } from '../lib/format'

function useDebounced(value, ms) {
    const [v, setV] = useState(value)
    useEffect(() => {
        const t = setTimeout(() => setV(value), ms)
        return () => clearTimeout(t)
    }, [value, ms])
    return v
}

// Catalog autocomplete. Calls onSelect(device) with a catalog entry.
export default function DeviceSearch({ selected, onSelect }) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState([])
    const [open, setOpen] = useState(false)
    const [highlight, setHighlight] = useState(0)
    const debounced = useDebounced(query, 200)
    const listId = useId()

    useEffect(() => {
        if (debounced.trim().length < 2) {
            setResults([])
            return
        }
        const ctrl = new AbortController()
        api(`/catalog/devices?q=${encodeURIComponent(debounced.trim())}&limit=8`, { auth: false, signal: ctrl.signal })
            .then((r) => {
                setResults(r)
                setHighlight(0)
            })
            .catch(() => {})
        return () => ctrl.abort()
    }, [debounced])

    if (selected) {
        return (
            <div className="flex items-center justify-between rounded-lg border border-brand-600 bg-brand-50 px-3 py-2.5">
                <div>
                    <p className="text-sm font-semibold text-slate-900">{selected.display_name}</p>
                    <p className="text-xs text-slate-600">
                        Launched {selected.release_year} at {inr(selected.launch_price)}
                    </p>
                </div>
                <button type="button" className="btn-ghost p-1.5" onClick={() => onSelect(null)} aria-label="Change device">
                    <X className="h-4 w-4" />
                </button>
            </div>
        )
    }

    const choose = (d) => {
        onSelect(d)
        setQuery('')
        setOpen(false)
    }

    return (
        <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden />
            <input
                className="input pl-9"
                placeholder="Search e.g. iPhone 6, Galaxy Tab, MacBook Air, Mi TV"
                value={query}
                role="combobox"
                aria-expanded={open && results.length > 0}
                aria-controls={listId}
                aria-label="Search device model"
                onChange={(e) => {
                    setQuery(e.target.value)
                    setOpen(true)
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                onKeyDown={(e) => {
                    if (!results.length) return
                    if (e.key === 'ArrowDown') {
                        e.preventDefault()
                        setHighlight((h) => Math.min(h + 1, results.length - 1))
                    } else if (e.key === 'ArrowUp') {
                        e.preventDefault()
                        setHighlight((h) => Math.max(h - 1, 0))
                    } else if (e.key === 'Enter') {
                        e.preventDefault()
                        choose(results[highlight])
                    }
                }}
            />
            {open && results.length > 0 && (
                <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                    {results.map((d, i) => (
                        <li
                            key={d.id}
                            role="option"
                            aria-selected={i === highlight}
                            onMouseDown={(e) => {
                                e.preventDefault()
                                choose(d)
                            }}
                            onMouseEnter={() => setHighlight(i)}
                            className={`flex cursor-pointer items-center justify-between px-3 py-2 text-sm ${i === highlight ? 'bg-slate-100' : ''}`}
                        >
                            <span className="font-medium text-slate-800">{d.display_name}</span>
                            <span className="text-xs text-slate-500">{d.release_year}</span>
                        </li>
                    ))}
                </ul>
            )}
            {open && debounced.trim().length >= 2 && results.length === 0 && (
                <p className="hint">No match in the catalog. Use “Enter details manually” below.</p>
            )}
        </div>
    )
}
