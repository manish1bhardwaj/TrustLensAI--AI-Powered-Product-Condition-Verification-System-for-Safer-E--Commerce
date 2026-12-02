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
            <div className="relative overflow-hidden rounded-xl bg-black ring-1 ring-white/[0.06]">
                <div className="relative mx-auto w-fit">
                    <img src={images[active].url} alt={`Inspection photo ${active + 1}`} className="mx-auto block max-h-[480px] w-auto" decoding="async" />
                    {showMarks &&
                        current.map((d, i) => {
                            const c = DETECTION_COLORS[d.label] || DETECTION_COLORS.scratch
                            return (
                                <div
                                    key={i}
                                    className={`pointer-events-none absolute rounded-sm border-2 ${c.border} shadow-[0_0_0_1px_rgba(0,0,0,0.4)]`}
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
                <span className="absolute left-3 top-3 rounded-md bg-ink-950/80 px-2 py-0.5 text-[11px] font-medium text-zinc-300 backdrop-blur">
                    Photo {active + 1} of {images.length}
                </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Photos">
                    {images.map((img) => {
                        const count = damage.filter((d) => d.image_index === img.index).length
                        const isActive = img.index === active
                        return (
                            <button
                                key={img.index}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setActive(img.index)}
                                className={`relative h-14 w-14 overflow-hidden rounded-lg ring-2 transition ${isActive ? 'ring-brand-400' : 'opacity-60 ring-transparent hover:opacity-100'}`}
                            >
                                <img src={img.url} alt={`Photo ${img.index + 1}`} className="h-full w-full object-cover" loading="lazy" />
                                {count > 0 && <span className="absolute right-0.5 top-0.5 rounded bg-rose-500 px-1 text-[10px] font-bold text-white">{count}</span>}
                            </button>
                        )
                    })}
                </div>
                {damage.some((d) => d.box) && (
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-400">
                        <input
                            type="checkbox"
                            checked={showMarks}
                            onChange={(e) => setShowMarks(e.target.checked)}
                            className="h-4 w-4 rounded border-white/20 bg-ink-950 accent-teal-400"
                        />
                        Show markings
                    </label>
                )}
            </div>
        </div>
    )
}
