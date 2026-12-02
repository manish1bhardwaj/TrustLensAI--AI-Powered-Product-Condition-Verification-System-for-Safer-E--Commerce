import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Fingerprint, IndianRupee, LayoutDashboard, LogOut, Menu, MessageSquare, Plus, ScanSearch, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

const AGENT_TOOLS = [
    { Icon: ScanSearch, label: 'Vision damage scan' },
    { Icon: IndianRupee, label: 'Fair-price engine' },
    { Icon: Fingerprint, label: 'Photo forensics' },
    { Icon: MessageSquare, label: 'Report copilot' },
]

function Footer() {
    return (
        <footer className="border-t border-white/[0.06]">
            <div className="container-page flex flex-col gap-2 py-6 text-xs text-zinc-500 sm:flex-row sm:justify-between">
                <span>© {new Date().getFullYear()} TrustLens AI</span>
                <span>AI assessments are estimates from photos. Always check the device in person when you can.</span>
            </div>
        </footer>
    )
}

const sideLink = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
        isActive ? 'bg-white/[0.07] text-zinc-50 ring-1 ring-white/10' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100'
    }`

function initials(name = '') {
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('')
}

// Signed-in users: sidebar workspace (top bar + drawer on small screens).
function AppShell({ user, onLogout, children }) {
    const [open, setOpen] = useState(false)
    const close = () => setOpen(false)

    const nav = (
        <nav className="space-y-1" aria-label="Main">
            <NavLink to="/dashboard" className={sideLink} onClick={close}>
                <LayoutDashboard className="h-4 w-4" aria-hidden /> Dashboard
            </NavLink>
            <NavLink to="/inspections/new" className={sideLink} onClick={close}>
                <ScanSearch className="h-4 w-4" aria-hidden /> New inspection
            </NavLink>
        </nav>
    )

    const account = (
        <div className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-gradient-to-br from-zinc-700 to-zinc-800 text-xs font-bold text-zinc-100">
                {initials(user.name) || '?'}
            </span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-zinc-100">{user.name}</p>
                <p className="truncate text-xs text-zinc-500">{user.email}</p>
            </div>
            <button type="button" onClick={onLogout} className="btn-ghost p-2" aria-label="Log out" title="Log out">
                <LogOut className="h-4 w-4" />
            </button>
        </div>
    )

    return (
        <div className="min-h-screen lg:grid lg:grid-cols-[256px_1fr]">
            <aside className="sticky top-0 hidden h-screen flex-col border-r border-white/[0.06] bg-ink-950/60 px-4 py-5 backdrop-blur-xl lg:flex">
                <Link to="/dashboard" className="px-1" aria-label="TrustLens AI dashboard">
                    <Logo />
                </Link>
                <Link to="/inspections/new" className="btn-primary mt-7 w-full">
                    <Plus className="h-4 w-4" aria-hidden /> New agent run
                </Link>
                <div className="mt-7">{nav}</div>

                <div className="mt-auto space-y-4">
                    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                        <p className="eyebrow">Agent tools</p>
                        <ul className="mt-2.5 space-y-2">
                            {AGENT_TOOLS.map(({ Icon, label }) => (
                                <li key={label} className="flex items-center gap-2.5 text-xs text-zinc-400">
                                    <Icon className="h-3.5 w-3.5 text-brand-300" aria-hidden />
                                    {label}
                                </li>
                            ))}
                        </ul>
                    </div>
                    {account}
                </div>
            </aside>

            <div className="flex min-h-screen min-w-0 flex-col">
                <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl lg:hidden">
                    <div className="container-page flex h-14 items-center justify-between">
                        <Link to="/dashboard" aria-label="TrustLens AI dashboard">
                            <Logo />
                        </Link>
                        <button
                            type="button"
                            className="btn-ghost p-2"
                            aria-label={open ? 'Close menu' : 'Open menu'}
                            aria-expanded={open}
                            onClick={() => setOpen((v) => !v)}
                        >
                            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                        </button>
                    </div>
                    {open && (
                        <div className="container-page space-y-3 border-t border-white/[0.06] py-3">
                            {nav}
                            {account}
                        </div>
                    )}
                </header>
                <main className="flex-1">{children}</main>
                <Footer />
            </div>
        </div>
    )
}

// Visitors: floating top bar.
function PublicShell({ children }) {
    return (
        <div className="flex min-h-screen flex-col">
            <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur-xl">
                <div className="container-page flex h-16 items-center justify-between">
                    <Link to="/" aria-label="TrustLens AI home">
                        <Logo />
                    </Link>
                    <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
                        <NavLink to="/login" className="btn-ghost px-3 py-2">
                            Log in
                        </NavLink>
                        <Link to="/signup" className="btn-primary px-3.5 py-2">
                            Get started
                        </Link>
                    </nav>
                </div>
            </header>
            <main className="flex-1">{children}</main>
            <Footer />
        </div>
    )
}

export default function Layout({ children }) {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    if (!user) return <PublicShell>{children}</PublicShell>
    return (
        <AppShell
            user={user}
            onLogout={() => {
                logout()
                navigate('/')
            }}
        >
            {children}
        </AppShell>
    )
}
