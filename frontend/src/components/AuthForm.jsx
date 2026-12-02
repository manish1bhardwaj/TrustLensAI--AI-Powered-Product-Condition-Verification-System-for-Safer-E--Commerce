import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Fingerprint, IndianRupee, MessageSquare, ScanSearch } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

const PERKS = [
    { Icon: ScanSearch, title: 'Vision damage scan', text: 'Every crack and scratch located and graded.' },
    { Icon: IndianRupee, title: 'Fair price for any age', text: 'From launch price, age and repair costs.' },
    { Icon: Fingerprint, title: 'Photo forensics', text: 'Reused, edited and screen photos flagged.' },
    { Icon: MessageSquare, title: 'Report copilot', text: 'Buyers ask questions, the agent answers.' },
]

export default function AuthForm({ mode }) {
    const isSignup = mode === 'signup'
    const { login, signup } = useAuth()
    const navigate = useNavigate()
    const location = useLocation()
    const [form, setForm] = useState({ name: '', email: '', password: '' })
    const [showPassword, setShowPassword] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

    const submit = async (e) => {
        e.preventDefault()
        setError('')
        setBusy(true)
        try {
            if (isSignup) await signup(form.name.trim(), form.email.trim(), form.password)
            else await login(form.email.trim(), form.password)
            toast.success(isSignup ? 'Account created' : 'Welcome back')
            navigate(location.state?.from || '/dashboard', { replace: true })
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    return (
        <div className="container-page grid items-center gap-12 py-12 sm:py-20 lg:grid-cols-2">
            <div className="mx-auto w-full max-w-sm animate-fade-up">
                <Logo />
                <h1 className="mt-8 text-2xl font-semibold tracking-tight text-zinc-50">{isSignup ? 'Create your account' : 'Welcome back'}</h1>
                <p className="mt-1.5 text-sm text-zinc-400">
                    {isSignup ? 'Inspect devices and share verified condition reports.' : 'Log in to your TrustLens workspace.'}
                </p>

                <form onSubmit={submit} className="mt-8 space-y-4">
                    {error && (
                        <p role="alert" className="rounded-xl border border-rose-400/25 bg-rose-400/[0.07] px-3.5 py-2.5 text-sm text-rose-200">
                            {error}
                        </p>
                    )}
                    {isSignup && (
                        <div>
                            <label htmlFor="name" className="label">
                                Full name
                            </label>
                            <input id="name" className="input" autoComplete="name" required minLength={2} maxLength={80} value={form.name} onChange={update('name')} />
                        </div>
                    )}
                    <div>
                        <label htmlFor="email" className="label">
                            Email
                        </label>
                        <input id="email" type="email" className="input" autoComplete="email" required value={form.email} onChange={update('email')} />
                    </div>
                    <div>
                        <label htmlFor="password" className="label">
                            Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                className="input pr-10"
                                autoComplete={isSignup ? 'new-password' : 'current-password'}
                                required
                                minLength={isSignup ? 8 : 1}
                                value={form.password}
                                onChange={update('password')}
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-2 top-2 rounded-lg p-1 text-zinc-500 hover:text-zinc-200"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        {isSignup && <p className="hint">At least 8 characters, with letters and numbers.</p>}
                    </div>
                    <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
                        {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
                    </button>
                </form>

                <p className="mt-6 text-sm text-zinc-400">
                    {isSignup ? 'Already have an account? ' : 'New to TrustLens? '}
                    <Link to={isSignup ? '/login' : '/signup'} state={location.state} className="font-semibold text-brand-300 hover:underline">
                        {isSignup ? 'Log in' : 'Create an account'}
                    </Link>
                </p>
            </div>

            <div className="relative hidden animate-fade-up overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-ink-850 to-ink-900 p-8 [animation-delay:120ms] lg:block">
                <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-400/15 blur-3xl" aria-hidden />
                <p className="eyebrow relative text-brand-300/80">Your inspection agent</p>
                <p className="relative mt-3 text-xl font-semibold leading-snug text-zinc-50">One run, four specialists working on every listing.</p>
                <ul className="relative mt-8 space-y-5">
                    {PERKS.map(({ Icon, title, text }) => (
                        <li key={title} className="flex gap-4">
                            <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-brand-400/10 text-brand-300 ring-1 ring-brand-400/20">
                                <Icon className="h-5 w-5" aria-hidden />
                            </span>
                            <div>
                                <p className="font-medium text-zinc-100">{title}</p>
                                <p className="text-sm text-zinc-400">{text}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    )
}
