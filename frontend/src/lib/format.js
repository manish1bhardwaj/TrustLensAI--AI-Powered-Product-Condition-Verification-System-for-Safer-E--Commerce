const inrFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const inr = (n) => (n == null || Number.isNaN(n) ? '—' : inrFormatter.format(n))

export const formatDate = (iso) =>
    iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

export const GRADE_STYLE = {
    'A+': 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    A: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    B: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    C: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    D: 'bg-rose-50 text-rose-700 ring-rose-600/20',
}

export const AUTH_STATUS = {
    verified: { label: 'Photos verified', style: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
    needs_review: { label: 'Photos need review', style: 'bg-amber-50 text-amber-800 ring-amber-600/20' },
    suspicious: { label: 'Suspicious photos', style: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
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
    smartphone: 'Front, back and edges in good light. Wipe the screen and avoid strong reflections.',
    tablet: 'Front, back and edges in good light. Wipe the screen and avoid strong reflections.',
    laptop: 'Lid closed (top), lid open showing screen and keyboard, the bottom, and the ports on each side.',
    smartwatch: 'Display, back sensor, case sides and the strap, close up in good light.',
    tv: 'The whole front with the screen off, the same with the screen on a plain white image, the back panel and the stand.',
}

export const DETECTION_COLORS = {
    crack: { border: 'border-rose-500', bg: 'bg-rose-500', text: 'text-rose-700', dot: 'bg-rose-500' },
    scratch: { border: 'border-amber-400', bg: 'bg-amber-400', text: 'text-amber-800', dot: 'bg-amber-400' },
    dent: { border: 'border-orange-500', bg: 'bg-orange-500', text: 'text-orange-700', dot: 'bg-orange-500' },
    stain: { border: 'border-sky-500', bg: 'bg-sky-500', text: 'text-sky-700', dot: 'bg-sky-500' },
    screen_defect: { border: 'border-violet-500', bg: 'bg-violet-500', text: 'text-violet-700', dot: 'bg-violet-500' },
    broken_part: { border: 'border-fuchsia-600', bg: 'bg-fuchsia-600', text: 'text-fuchsia-700', dot: 'bg-fuchsia-600' },
}

export const titleCase = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, ' ') : '')
