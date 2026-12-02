import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import Logo from './Logo'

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
        <div className="container-page flex justify-center py-12 sm:py-20">
            <div className="w-full max-w-sm">
                <div className="flex justify-center">
                    <Logo />
                </div>
                <h1 className="mt-6 text-center text-2xl font-bold tracking-tight text-slate-900">{isSignup ? 'Create your account' : 'Log in'}</h1>
                <p className="mt-1 text-center text-sm text-slate-500">
                    {isSignup ? 'Inspect devices and share verified condition reports.' : 'Welcome back to TrustLens.'}
                </p>

                <form onSubmit={submit} className="card mt-8 space-y-4 p-6" noValidate={false}>
                    {error && (
                        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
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
                                className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:text-slate-600"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        {isSignup && <p className="hint">At least 8 characters, with letters and numbers.</p>}
                    </div>
                    <button type="submit" className="btn-primary w-full" disabled={busy}>
                        {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Log in'}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-slate-600">
                    {isSignup ? 'Already have an account? ' : 'New to TrustLens? '}
                    <Link to={isSignup ? '/login' : '/signup'} state={location.state} className="font-semibold text-brand-700 hover:underline">
                        {isSignup ? 'Log in' : 'Create an account'}
                    </Link>
                </p>
            </div>
        </div>
    )
}
