import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingSpinner from '../components/LoadingSpinner'
import { Mail, Lock, Eye, EyeOff, Sparkles, ShieldCheck, ArrowRight, Scan, Activity } from 'lucide-react'

export default function Login() {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [errors, setErrors] = useState({})
    const { login } = useAuth()
    const navigate = useNavigate()

    const validate = () => {
        const errs = {}
        if (!email.trim()) errs.email = 'Email is required'
        if (!password) errs.password = 'Password is required'
        setErrors(errs)
        return Object.keys(errs).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!validate()) return
        setLoading(true)
        const success = await login(email, password)
        setLoading(false)
        if (success) navigate('/dashboard')
    }

    return (
        <div className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-12 cyber-grid">
            {/* Ambient Lighting Orbs */}
            <div className="absolute top-1/3 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-1/3 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-[120px] pointer-events-none" />

            <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
                {/* Left Side: Cyber Feature Spotlight */}
                <div className="hidden lg:flex flex-col gap-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono w-fit">
                        <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Encrypted Auditor Authentication</span>
                    </div>

                    <h1 className="font-heading text-4xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
                        Access the <span className="gradient-text-cyber">TrustLens AI</span> Mission Control.
                    </h1>

                    <p className="text-slate-400 text-sm leading-relaxed max-w-md">
                        Resume automated hardware inspections, verify multi-angle condition reports, and compute actuarial market valuations.
                    </p>

                    {/* Telemetry Preview Card */}
                    <div className="p-5 rounded-2xl bg-slate-900/60 border border-white/10 backdrop-blur-xl">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
                                    <Activity className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="font-heading text-sm font-bold text-white">Security Protocol</h4>
                                    <p className="text-[11px] font-mono text-slate-400">JWT Token Rotation &bull; AES-256</p>
                                </div>
                            </div>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                                ACTIVE
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 text-center">
                                <p className="text-[10px] font-mono uppercase text-slate-400">Zero-Shot Gate</p>
                                <p className="font-mono text-base font-bold text-cyan-400 mt-1">CLIP</p>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 text-center">
                                <p className="text-[10px] font-mono uppercase text-slate-400">Moiré Audit</p>
                                <p className="font-mono text-base font-bold text-violet-400 mt-1">2D-FFT</p>
                            </div>
                            <div className="p-3 rounded-xl bg-slate-950/60 border border-white/5 text-center">
                                <p className="text-[10px] font-mono uppercase text-slate-400">Valuation</p>
                                <p className="font-mono text-base font-bold text-emerald-400 mt-1">Bounded</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Side: Glass Login Card */}
                <div>
                    <div className="p-8 sm:p-10 rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl backdrop-blur-2xl">
                        <div className="mb-6">
                            <h2 className="font-heading text-2xl font-bold text-white">Sign in to console</h2>
                            <p className="text-slate-400 text-xs sm:text-sm mt-1">Enter your credentials to access the inspection suite.</p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Email */}
                            <div>
                                <label className="text-xs font-mono text-slate-300 block mb-1.5">Email Address</label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="auditor@trustlens.ai"
                                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                                    />
                                </div>
                                {errors.email && <p className="text-xs text-rose-400 mt-1 font-mono">{errors.email}</p>}
                            </div>

                            {/* Password */}
                            <div>
                                <label className="text-xs font-mono text-slate-300 block mb-1.5">Password</label>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-10 pr-10 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                                {errors.password && <p className="text-xs text-rose-400 mt-1 font-mono">{errors.password}</p>}
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="btn-cyber-primary w-full py-3 mt-2 flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <>
                                        <LoadingSpinner size="sm" />
                                        <span>Authenticating...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Enter Platform</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>

                            <div className="text-center pt-3 border-t border-white/5">
                                <span className="text-xs text-slate-400">
                                    Need an account?{' '}
                                    <Link to="/signup" className="text-cyan-400 hover:underline font-semibold">
                                        Create auditor profile
                                    </Link>
                                </span>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    )
}
