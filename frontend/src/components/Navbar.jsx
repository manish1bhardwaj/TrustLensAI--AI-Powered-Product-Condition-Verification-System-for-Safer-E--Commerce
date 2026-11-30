import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useState } from 'react'
import { Scan, LayoutDashboard, UploadCloud, LogOut, Menu, X, Sparkles, ShieldCheck } from 'lucide-react'

export default function Navbar() {
    const { user, logout, isAuthenticated } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const [mobileOpen, setMobileOpen] = useState(false)

    const scrollToSection = (id) => {
        setMobileOpen(false)
        if (location.pathname !== '/') {
            navigate('/')
            setTimeout(() => {
                document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
            }, 300)
        } else {
            document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
        }
    }

    const handleLogout = () => {
        logout()
        navigate('/')
    }

    const isActive = (path) => location.pathname === path

    return (
        <nav className="sticky top-0 z-50 bg-[#030712]/80 backdrop-blur-xl border-b border-cyan-500/20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Logo */}
                    <div className="flex items-center gap-8">
                        <Link to="/" className="flex items-center gap-3 group">
                            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-violet-600 p-[1px] shadow-lg shadow-cyan-500/20 group-hover:shadow-cyan-500/40 transition-all">
                                <div className="w-full h-full bg-[#030712] rounded-[11px] flex items-center justify-center">
                                    <Scan className="w-5 h-5 text-cyan-400 group-hover:rotate-12 transition-transform duration-300" />
                                </div>
                            </div>
                            <div className="flex flex-col">
                                <span className="font-heading text-lg font-bold tracking-tight text-white flex items-center gap-1.5">
                                    TrustLens <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-sky-300 to-violet-400">AI</span>
                                </span>
                                <span className="text-[10px] uppercase font-mono tracking-widest text-cyan-400/80 -mt-1">
                                    Vision Diagnostics
                                </span>
                            </div>
                        </Link>

                        {/* Nav links */}
                        <div className="hidden md:flex items-center gap-2">
                            {isAuthenticated ? (
                                <>
                                    <Link
                                        to="/dashboard"
                                        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                                            isActive('/dashboard')
                                                ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 shadow-sm shadow-cyan-500/20'
                                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                        }`}
                                    >
                                        <LayoutDashboard className="w-4 h-4 text-cyan-400" />
                                        Dashboard
                                    </Link>
                                    <Link
                                        to="/upload"
                                        className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${
                                            isActive('/upload')
                                                ? 'bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 shadow-sm shadow-cyan-500/20'
                                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                        }`}
                                    >
                                        <UploadCloud className="w-4 h-4 text-cyan-400" />
                                        New Inspection
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={() => scrollToSection('features')}
                                        className="text-slate-300 text-sm font-medium hover:text-cyan-300 hover:bg-slate-800/60 px-3 py-1.5 rounded-lg transition-all"
                                    >
                                        Capabilities
                                    </button>
                                    <button
                                        onClick={() => scrollToSection('workflow')}
                                        className="text-slate-300 text-sm font-medium hover:text-cyan-300 hover:bg-slate-800/60 px-3 py-1.5 rounded-lg transition-all"
                                    >
                                        Pipeline
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Right side */}
                    <div className="hidden md:flex items-center gap-3">
                        {isAuthenticated ? (
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-white/10">
                                    <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-violet-600 flex items-center justify-center text-xs font-bold text-white shadow-sm">
                                        {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="text-xs font-semibold text-slate-200">{user?.name}</span>
                                        <span className="text-[10px] font-mono text-cyan-400 flex items-center gap-1">
                                            <ShieldCheck className="w-2.5 h-2.5" /> Verified Auditor
                                        </span>
                                    </div>
                                </div>
                                <button
                                    onClick={handleLogout}
                                    title="Logout"
                                    className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
                                >
                                    <LogOut className="w-4 h-4" />
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-3">
                                <Link
                                    to="/login"
                                    className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
                                >
                                    Sign In
                                </Link>
                                <Link
                                    to="/signup"
                                    className="btn-cyber-primary text-xs flex items-center gap-1.5"
                                >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    Launch Engine
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile Toggle */}
                    <button
                        className="md:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60"
                        onClick={() => setMobileOpen(!mobileOpen)}
                    >
                        {mobileOpen ? <X className="w-6 h-6 text-cyan-400" /> : <Menu className="w-6 h-6" />}
                    </button>
                </div>

                {/* Mobile Menu */}
                {mobileOpen && (
                    <div className="md:hidden py-4 border-t border-cyan-500/10 bg-[#030712]/95 backdrop-blur-xl">
                        {isAuthenticated ? (
                            <div className="flex flex-col gap-2">
                                <Link
                                    to="/dashboard"
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-2 px-3 py-2 text-slate-200 hover:text-cyan-300 hover:bg-slate-800/60 rounded-lg text-sm"
                                >
                                    <LayoutDashboard className="w-4 h-4 text-cyan-400" /> Dashboard
                                </Link>
                                <Link
                                    to="/upload"
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-2 px-3 py-2 text-slate-200 hover:text-cyan-300 hover:bg-slate-800/60 rounded-lg text-sm"
                                >
                                    <UploadCloud className="w-4 h-4 text-cyan-400" /> New Inspection
                                </Link>
                                <div className="pt-3 border-t border-slate-800 mt-2 flex items-center justify-between px-3">
                                    <div className="flex items-center gap-2">
                                        <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-violet-600 flex items-center justify-center text-xs font-bold text-white">
                                            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                                        </div>
                                        <span className="text-sm font-medium text-slate-200">{user?.name}</span>
                                    </div>
                                    <button
                                        onClick={() => { handleLogout(); setMobileOpen(false) }}
                                        className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1"
                                    >
                                        <LogOut className="w-3.5 h-3.5" /> Logout
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2">
                                <button
                                    onClick={() => scrollToSection('features')}
                                    className="text-left px-3 py-2 text-slate-200 hover:text-cyan-300 text-sm"
                                >
                                    Capabilities
                                </button>
                                <button
                                    onClick={() => scrollToSection('workflow')}
                                    className="text-left px-3 py-2 text-slate-200 hover:text-cyan-300 text-sm"
                                >
                                    Pipeline
                                </button>
                                <Link
                                    to="/login"
                                    onClick={() => setMobileOpen(false)}
                                    className="px-3 py-2 text-slate-200 hover:text-cyan-300 text-sm"
                                >
                                    Sign In
                                </Link>
                                <Link
                                    to="/signup"
                                    onClick={() => setMobileOpen(false)}
                                    className="btn-cyber-primary text-center mt-2"
                                >
                                    Launch Engine
                                </Link>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </nav>
    )
}
