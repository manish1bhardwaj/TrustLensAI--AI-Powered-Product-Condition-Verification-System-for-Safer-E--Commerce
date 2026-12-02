import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import toast from 'react-hot-toast'

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 10

// Controlled list of File objects with previews. Originals are uploaded unmodified so
// camera metadata stays available for the authenticity checks.
export default function PhotoPicker({ files, onChange, max = 6, id = 'photos' }) {
    const [dragging, setDragging] = useState(false)
    const [previews, setPreviews] = useState([])
    const inputRef = useRef(null)

    useEffect(() => {
        const urls = files.map((f) => URL.createObjectURL(f))
        setPreviews(urls)
        return () => urls.forEach((u) => URL.revokeObjectURL(u))
    }, [files])

    const add = (list) => {
        const incoming = [...list]
        const valid = incoming.filter((f) => {
            if (!ACCEPT.includes(f.type)) {
                toast.error(`${f.name}: use JPEG, PNG or WebP`)
                return false
            }
            if (f.size > MAX_MB * 1024 * 1024) {
                toast.error(`${f.name}: larger than ${MAX_MB} MB`)
                return false
            }
            return true
        })
        const next = [...files, ...valid].slice(0, max)
        if (files.length + valid.length > max) toast.error(`Up to ${max} photos`)
        onChange(next)
    }

    return (
        <div>
            <label
                htmlFor={id}
                onDragOver={(e) => {
                    e.preventDefault()
                    setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault()
                    setDragging(false)
                    add(e.dataTransfer.files)
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
                    dragging ? 'border-brand-600 bg-brand-50' : 'border-slate-300 bg-white hover:border-brand-600'
                }`}
            >
                <ImagePlus className="h-8 w-8 text-brand-700" aria-hidden />
                <span className="mt-2 text-sm font-semibold text-slate-800">Add photos</span>
                <span className="mt-1 text-xs text-slate-500">
                    Drag & drop or browse · JPEG, PNG, WebP · up to {max} photos, {MAX_MB} MB each
                </span>
                <input
                    ref={inputRef}
                    id={id}
                    type="file"
                    accept={ACCEPT.join(',')}
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                        add(e.target.files)
                        e.target.value = ''
                    }}
                />
            </label>

            {files.length > 0 && (
                <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {files.map((f, i) => (
                        <li key={`${f.name}-${i}`} className="relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                            {previews[i] && <img src={previews[i]} alt={`Selected photo ${i + 1}`} className="h-full w-full object-cover" />}
                            <button
                                type="button"
                                onClick={() => onChange(files.filter((_, j) => j !== i))}
                                className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white hover:bg-slate-900"
                                aria-label={`Remove photo ${i + 1}`}
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
