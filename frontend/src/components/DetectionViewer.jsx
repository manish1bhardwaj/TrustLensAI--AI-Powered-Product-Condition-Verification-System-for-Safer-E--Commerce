import { useState } from 'react'
import { DETECTION_COLORS, titleCase } from '../lib/format'

// Boxes are normalized (0..1) to the photo, so they are positioned with percentages and
// stay aligned at any rendered size.
export default function DetectionViewer({ images, detections }) {
    const [active, setActive] = useState(0)
    const [showMarks, setShowMarks] = useState(true)
    if (!images?.length) return null

    const damage = detections.filter((d) => d.impact !== 'none')
    const current = damage.filter((d) => d.image_index === active && d.box)

    return (
        <div>
            <div className="relative overflow-hidden rounded-lg bg-slate-900">
                <div className="relative mx-auto w-fit">
                    <img
                        src={images[active].url}
                        alt={`Inspection photo ${active + 1}`}
                        className="mx-auto block max-h-[480px] w-auto"
                        decoding="async"
                    />
                    {showMarks &&
                        current.map((d, i) => {
                            const c = DETECTION_COLORS[d.label] || DETECTION_COLORS.scratch
                            return (
                                <div
                                    key={i}
                                    className={`pointer-events-none absolute border-2 ${c.border} rounded-sm`}
                                    style={{
                                        left: `${d.box.x * 100}%`,
                                        top: `${d.box.y * 100}%`,
                                        width: `${d.box.w * 100}%`,
                                        height: `${d.box.h * 100}%`,
                                    }}
                                >
                                    <span className={`absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 text-[11px] font-semibold text-white ${c.bg}`}>
                                        {titleCase(d.label)} {Math.round(d.confidence * 100)}%
                                    </span>
                                </div>
                            )
                        })}
                </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-2" role="tablist" aria-label="Photos">
                    {images.map((img) => {
                        const count = damage.filter((d) => d.image_index === img.index).length
                        return (
                            <button
                                key={img.index}
                                type="button"
                                role="tab"
                                aria-selected={img.index === active}
                                onClick={() => setActive(img.index)}
                                className={`relative h-14 w-14 overflow-hidden rounded-md border-2 ${img.index === active ? 'border-brand-600' : 'border-transparent opacity-70 hover:opacity-100'}`}
                            >
                                <img src={img.url} alt={`Photo ${img.index + 1}`} className="h-full w-full object-cover" loading="lazy" />
                                {count > 0 && (
                                    <span className="absolute right-0.5 top-0.5 rounded bg-rose-600 px-1 text-[10px] font-bold text-white">{count}</span>
                                )}
                            </button>
                        )
                    })}
                </div>
                {damage.some((d) => d.box) && (
                    <label className="flex items-center gap-2 text-sm text-slate-600">
                        <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} className="rounded border-slate-300 text-brand-700" />
                        Show markings
                    </label>
                )}
            </div>
        </div>
    )
}
