import { useEffect, useState } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import toast from 'react-hot-toast'

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 10

// Controlled list of File objects with previews. Originals are uploaded unmodified so
// camera metadata stays available for the authenticity checks.
export default function PhotoPicker({ files, onChange, max = 6, id = 'photos', disabled = false }) {
    const [dragging, setDragging] = useState(false)
    const [previews, setPreviews] = useState([])

    useEffect(() => {
        const urls = files.map((f) => URL.createObjectURL(f))
        setPreviews(urls)
        return () => urls.forEach((u) => URL.revokeObjectURL(u))
    }, [files])

    const add = (list) => {
        if (disabled) return
        const valid = [...list].filter((f) => {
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
        if (files.length + valid.length > max) toast.error(`Up to ${max} photos`)
        onChange([...files, ...valid].slice(0, max))
    }

    const full = files.length >= max

    return (
        <div>
            {!full && (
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
                    className={`group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed px-4 py-9 text-center transition-colors ${
                        dragging ? 'border-brand-400 bg-brand-400/[0.06]' : 'border-white/15 bg-white/[0.02] hover:border-brand-400/60 hover:bg-white/[0.04]'
                    } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
                >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-400/10 text-brand-300 ring-1 ring-brand-400/25 transition group-hover:scale-105">
                        {files.length ? <ImagePlus className="h-5 w-5" aria-hidden /> : <Camera className="h-5 w-5" aria-hidden />}
                    </span>
                    <span className="mt-3 text-sm font-semibold text-zinc-100">{files.length ? 'Add more photos' : 'Drop photos here or browse'}</span>
                    <span className="mt-1 text-xs text-zinc-500">
                        JPEG, PNG or WebP · up to {max} photos, {MAX_MB} MB each
                    </span>
                    <input
                        id={id}
                        type="file"
                        accept={ACCEPT.join(',')}
                        multiple
                        disabled={disabled}
                        className="sr-only"
                        onChange={(e) => {
                            add(e.target.files)
                            e.target.value = ''
                        }}
                    />
                </label>
            )}

            {files.length > 0 && (
                <ul className={`grid grid-cols-3 gap-3 sm:grid-cols-6 ${full ? '' : 'mt-3'}`}>
                    {files.map((f, i) => (
                        <li key={`${f.name}-${i}`} className="group relative aspect-square overflow-hidden rounded-xl border border-white/10 bg-ink-800">
                            {previews[i] && <img src={previews[i]} alt={`Selected photo ${i + 1}`} className="h-full w-full object-cover" />}
                            <span className="absolute bottom-1 left-1 rounded-md bg-ink-950/80 px-1.5 text-[10px] font-semibold text-zinc-300">{i + 1}</span>
                            {!disabled && (
                                <button
                                    type="button"
                                    onClick={() => onChange(files.filter((_, j) => j !== i))}
                                    className="absolute right-1 top-1 rounded-full bg-ink-950/80 p-1 text-zinc-200 hover:bg-rose-500 hover:text-white"
                                    aria-label={`Remove photo ${i + 1}`}
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
