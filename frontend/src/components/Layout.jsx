import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Plus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

const navClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:text-slate-900'}`

export default function Layout({ children }) {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const [open, setOpen] = useState(false)

    const handleLogout = () => {
        logout()
        setOpen(false)
        navigate('/')
    }

    const links = user ? (
        <>
            <NavLink to="/dashboard" className={navClass} onClick={() => setOpen(false)}>
                Dashboard
            </NavLink>
            <Link to="/inspections/new" className="btn-primary py-2" onClick={() => setOpen(false)}>
                <Plus className="h-4 w-4" aria-hidden /> New inspection
            </Link>
            <button type="button" onClick={handleLogout} className="btn-ghost py-2" title={`Log out ${user.email}`}>
                <LogOut className="h-4 w-4" aria-hidden /> Log out
            </button>
        </>
    ) : (
        <>
            <NavLink to="/login" className={navClass} onClick={() => setOpen(false)}>
                Log in
            </NavLink>
            <Link to="/signup" className="btn-primary py-2" onClick={() => setOpen(false)}>
                Get started
            </Link>
        </>
    )

    return (
        <div className="flex min-h-screen flex-col">
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
                <div className="container-page flex h-16 items-center justify-between">
                    <Link to={user ? '/dashboard' : '/'} aria-label="TrustLens AI home">
                        <Logo />
                    </Link>
                    <nav className="hidden items-center gap-2 sm:flex" aria-label="Main">
                        {links}
                    </nav>
                    <button
                        type="button"
                        className="btn-ghost p-2 sm:hidden"
                        aria-label={open ? 'Close menu' : 'Open menu'}
                        aria-expanded={open}
                        onClick={() => setOpen((v) => !v)}
                    >
                        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </button>
                </div>
                {open && (
                    <nav className="container-page flex flex-col gap-2 border-t border-slate-100 py-3 sm:hidden" aria-label="Mobile">
                        {links}
                    </nav>
                )}
            </header>
            <main className="flex-1">{children}</main>
            <footer className="border-t border-slate-200 bg-white">
                <div className="container-page flex flex-col gap-2 py-6 text-xs text-slate-500 sm:flex-row sm:justify-between">
                    <span>© {new Date().getFullYear()} TrustLens AI</span>
                    <span>AI assessments are estimates from photos. Always check the device in person when you can.</span>
                </div>
            </footer>
        </div>
    )
}
