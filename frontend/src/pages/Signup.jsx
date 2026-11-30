import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoadingSpinner from '../components/LoadingSpinner'
import { User, Mail, Lock, Eye, EyeOff, Sparkles, ShieldCheck, ArrowRight, Activity, Cpu } from 'lucide-react'

export default function Signup() {
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [errors, setErrors] = useState({})
    const { signup } = useAuth()
    const navigate = useNavigate()

    const validate = () => {
        const errs = {}
        if (!name.trim()) errs.name = 'Name is required'
        if (!email.trim()) errs.email = 'Email is required'
        else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Invalid email'
        if (!password) errs.password = 'Password is required'
        else if (password.length < 6) errs.password = 'Minimum 6 characters'
        if (password !== confirmPassword) errs.confirmPassword = 'Passwords do not match'
        setErrors(errs)
        return Object.keys(errs).length === 0
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!validate()) return
        setLoading(true)
        const success = await signup(name, email, password)
        setLoading(false)
        if (success) navigate('/dashboard')
    }

    return (
        <div className="relative min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-12 cyber-grid">
            {/* Ambient Lighting Orbs */}
            <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-[120px] pointer-events-none" />

            <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
                {/* Left Side: Spotlight */}
                <div className="hidden lg:flex flex-col gap-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-mono w-fit">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Instant Access Onboarding</span>
                    </div>

                    <h1 className="font-heading text-4xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
                        Deploy Next-Gen <span className="gradient-text-cyber">Hardware AI</span> Diagnostics.
                    </h1>

                    <p className="text-slate-400 text-sm leading-relaxed max-w-md">
                        Join certified hardware auditors and second-hand electronics marketplaces using computer vision and actuarial pricing models.
                    </p>

                    <div className="space-y-3">
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/50 border border-white/5">
                            <ShieldCheck className="w-5 h-5 text-cyan-400 flex-shrink-0" />
                            <span className="text-xs text-slate-300">Zero-Shot Domain Gatekeeper blocks fake/dummy glass images</span>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/50 border border-white/5">
                            <Activity className="w-5 h-5 text-violet-400 flex-shrink-0" />
                            <span className="text-xs text-slate-300">2D-FFT Moiré forensics identifies screens photographed from monitors</span>
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-900/50 border border-white/5">
                            <Cpu className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                            <span className="text-xs text-slate-300">Actuarial pricing engine strictly bounded by mint baseline and scrap floor</span>
                        </div>
                    </div>
                </div>

                {/* Right Side: Glass Signup Card */}
                <div>
                    <div className="p-8 sm:p-10 rounded-3xl bg-slate-900/80 border border-white/10 shadow-2xl backdrop-blur-2xl">
                        <div className="mb-6">
                            <h2 className="font-heading text-2xl font-bold text-white">Create auditor profile</h2>
                            <p className="text-slate-400 text-xs sm:text-sm mt-1">Free access to full diagnostics and PDF report generator.</p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Full Name */}
                            <div>
                                <label className="text-xs font-mono text-slate-300 block mb-1.5">Full Name</label>
                                <div className="relative">
                                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Alex Rivera"
                                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                                    />
                                </div>
                                {errors.name && <p className="text-xs text-rose-400 mt-1 font-mono">{errors.name}</p>}
                            </div>

                            {/* Email */}
                            <div>
                                <label className="text-xs font-mono text-slate-300 block mb-1.5">Email Address</label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="alex@example.com"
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

                            {/* Confirm Password */}
                            <div>
                                <label className="text-xs font-mono text-slate-300 block mb-1.5">Confirm Password</label>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                                        className="w-full bg-slate-950/80 border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500"
                                    />
                                </div>
                                {errors.confirmPassword && <p className="text-xs text-rose-400 mt-1 font-mono">{errors.confirmPassword}</p>}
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
                                        <span>Creating Account...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Register & Launch Suite</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>

                            <div className="text-center pt-3 border-t border-white/5">
                                <span className="text-xs text-slate-400">
                                    Already registered?{' '}
                                    <Link to="/login" className="text-cyan-400 hover:underline font-semibold">
                                        Sign in here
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
