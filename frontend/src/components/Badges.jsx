import { AUTH_STATUS, GRADE_STYLE } from '../lib/format'

export function GradeBadge({ grade, label }) {
    return (
        <span className={`badge ${GRADE_STYLE[grade] || GRADE_STYLE.B}`}>
            Grade {grade}
            {label ? ` · ${label}` : ''}
        </span>
    )
}

export function AuthBadge({ status }) {
    const s = AUTH_STATUS[status]
    if (!s) return null
    return <span className={`badge ${s.style}`}>{s.label}</span>
}
