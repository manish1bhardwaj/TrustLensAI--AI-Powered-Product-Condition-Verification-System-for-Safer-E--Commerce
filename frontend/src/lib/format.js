const inrFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const inr = (n) => (n == null || Number.isNaN(n) ? '—' : inrFormatter.format(n))

export const formatDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

export const GRADE_STYLE = {
    'A+': 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
    A: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
    B: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
    C: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
    D: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
}

// Hex values for SVG rings and glows (same hues as GRADE_STYLE).
export const GRADE_HEX = { 'A+': '#34d399', A: '#34d399', B: '#38bdf8', C: '#fbbf24', D: '#fb7185' }

export const AUTH_STATUS = {
    verified: { label: 'Photos verified', style: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25' },
    needs_review: { label: 'Photos need review', style: 'bg-amber-400/10 text-amber-300 ring-amber-400/25' },
    suspicious: { label: 'Suspicious photos', style: 'bg-rose-400/10 text-rose-300 ring-rose-400/25' },
}

// How the device identity was established (report.device.source).
export const DEVICE_SOURCE = {
    catalog: 'Matched in the device catalog',
    ai_identified: 'Recognised from the photos',
    ai_estimate: 'Launch details estimated by AI',
    seller_provided: 'Details provided by the seller',
}

export const DECLARED_CONDITIONS = [
    { value: 'like_new', label: 'Like new', hint: 'No visible marks at all' },
    { value: 'excellent', label: 'Excellent', hint: 'Faint marks only up close' },
    { value: 'good', label: 'Good', hint: 'Visible scratches or scuffs' },
    { value: 'fair', label: 'Fair', hint: 'Heavy wear, dents or a crack' },
    { value: 'poor', label: 'Poor', hint: 'Major damage, needs repair' },
]

export const CATEGORIES = [
    { value: 'smartphone', label: 'Smartphone' },
    { value: 'tablet', label: 'Tablet' },
    { value: 'laptop', label: 'Laptop' },
    { value: 'smartwatch', label: 'Smartwatch' },
    { value: 'tv', label: 'TV' },
]

export const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label || titleCase(value)

// What good inspection photos look like for each kind of device.
export const PHOTO_TIPS = {
    auto: 'Front, back and every edge in good light, plus a close-up of any damage. Wipe screens and avoid reflections.',
    smartphone: 'Front, back and edges in good light. Wipe the screen and avoid strong reflections.',
    tablet: 'Front, back and edges in good light. Wipe the screen and avoid strong reflections.',
    laptop: 'Lid closed (top), lid open showing screen and keyboard, the bottom, and the ports on each side.',
    smartwatch: 'Display, back sensor, case sides and the strap, close up in good light.',
    tv: 'The whole front with the screen off, the same with the screen on a plain white image, the back panel and the stand.',
}

export const DETECTION_COLORS = {
    crack: { border: 'border-rose-400', bg: 'bg-rose-500', text: 'text-rose-300', dot: 'bg-rose-400' },
    scratch: { border: 'border-amber-300', bg: 'bg-amber-500', text: 'text-amber-300', dot: 'bg-amber-300' },
    dent: { border: 'border-orange-400', bg: 'bg-orange-500', text: 'text-orange-300', dot: 'bg-orange-400' },
    stain: { border: 'border-sky-400', bg: 'bg-sky-500', text: 'text-sky-300', dot: 'bg-sky-400' },
    screen_defect: { border: 'border-violet-400', bg: 'bg-violet-500', text: 'text-violet-300', dot: 'bg-violet-400' },
    broken_part: { border: 'border-fuchsia-400', bg: 'bg-fuchsia-600', text: 'text-fuchsia-300', dot: 'bg-fuchsia-400' },
}

export const titleCase = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '')
