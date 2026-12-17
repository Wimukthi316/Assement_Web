import { useState } from 'react'
import { BookOpen, Mail, Lock, Loader2, AlertCircle, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

const inputClass =
  'w-full h-11 pl-10 pr-3 text-sm rounded-lg bg-white/80 dark:bg-slate-900/50 border border-teal-900/10 dark:border-teal-400/15 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600'

const labelClass =
  'block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-[0.14em] mb-1.5'

export default function LoginPage() {
  const {
    loginWithEmail,
    signUpWithEmail,
    loginWithGoogle,
    authError,
    setAuthError,
    sessionExpired,
    clearSessionExpired,
  } = useAuth()
  const [mode, setMode] = useState('login')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [localError, setLocalError] = useState('')

  function switchMode(nextMode) {
    setMode(nextMode)
    setLocalError('')
    setAuthError(null)
    clearSessionExpired()
    if (nextMode === 'login') setFullName('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setLocalError('')
    setAuthError(null)
    clearSessionExpired()

    if (mode === 'signup' && !fullName.trim()) {
      setLocalError('Please enter your full name')
      return
    }
    if (!email.trim() || !password) {
      setLocalError('Please enter both email and password')
      return
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') await loginWithEmail(email.trim(), password)
      else await signUpWithEmail(email.trim(), password, fullName.trim())
    } catch {
      // authError
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogleSignIn() {
    setLocalError('')
    setAuthError(null)
    clearSessionExpired()
    setSubmitting(true)
    try {
      await loginWithGoogle()
    } catch {
      // authError
    } finally {
      setSubmitting(false)
    }
  }

  const displayError = localError || authError

  return (
    <div className="app-atmosphere min-h-screen text-slate-900 dark:text-slate-100">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20">
        <ThemeToggle />
      </div>

      <div className="relative min-h-screen grid lg:grid-cols-2">
        {/* Brand plane — hero-level AssignTrack */}
        <section className="relative hidden lg:flex flex-col justify-center p-12 xl:p-16 overflow-hidden border-r border-teal-900/10 dark:border-teal-400/10">
          <div
            className="pointer-events-none absolute inset-0 opacity-90"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 30%, rgba(15,118,110,0.22), transparent 42%), radial-gradient(circle at 80% 70%, rgba(13,148,136,0.14), transparent 40%)',
            }}
          />
          <div className="relative max-w-lg">
            <div className="inline-flex items-center gap-3 mb-10 animate-fade">
              <div className="w-11 h-11 rounded-lg bg-teal-700 dark:bg-teal-500 flex items-center justify-center text-white dark:text-slate-950">
                <BookOpen size={20} />
              </div>
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-800/70 dark:text-teal-300/80">
                Operations desk
              </span>
            </div>

            <h1 className="brand-mark text-6xl xl:text-7xl text-slate-900 dark:text-white leading-[0.95] animate-rise">
              AssignTrack
            </h1>
            <p className="mt-5 text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-md animate-rise animate-rise-delay-1">
              Track clients, modules, and subcontractor payouts in one calm workspace —
              seasons, settlements, and profit in clear view.
            </p>
            <p className="mt-10 text-xs text-slate-500 dark:text-slate-500 animate-fade">
              Firebase-secured · Built for assignment workflows
            </p>
          </div>
        </section>

        {/* Auth */}
        <section className="relative flex items-center justify-center px-4 py-16 sm:px-8">
          <div className="w-full max-w-[400px] animate-rise">
            <div className="lg:hidden text-center mb-10">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-teal-700 text-white mb-4">
                <BookOpen size={22} />
              </div>
              <h1 className="brand-mark text-3xl text-slate-900 dark:text-white">AssignTrack</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Assignment & subcontractor management
              </p>
            </div>

            <div className="mb-8">
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                {mode === 'login' ? 'Welcome back' : 'Create your desk'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                {mode === 'login'
                  ? 'Sign in to continue managing your season.'
                  : 'Set up an account to start tracking assignments.'}
              </p>
            </div>

            <div className="flex gap-1 p-1 rounded-xl bg-slate-900/5 dark:bg-white/5 border border-teal-900/8 dark:border-teal-400/10 mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                disabled={submitting}
                className={`flex-1 h-10 rounded-lg text-sm font-semibold transition-colors ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                disabled={submitting}
                className={`flex-1 h-10 rounded-lg text-sm font-semibold transition-colors ${
                  mode === 'signup'
                    ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
                }`}
              >
                Sign Up
              </button>
            </div>

            {sessionExpired && !displayError && (
              <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200/80 dark:border-amber-800 px-3.5 py-3 mb-4">
                <AlertCircle size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  Session expired after 30 minutes idle. Please sign in again.
                </p>
              </div>
            )}

            {displayError && (
              <div className="flex items-start gap-2.5 rounded-lg bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 px-3.5 py-3 mb-4">
                <AlertCircle size={16} className="text-rose-500 shrink-0 mt-0.5" />
                <p className="text-sm text-rose-700 dark:text-rose-300">{displayError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className={labelClass}>
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your name"
                      disabled={submitting}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className={labelClass}>Email</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-lg text-sm font-semibold bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-slate-950 disabled:opacity-60 text-white flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {mode === 'login' ? 'Signing in…' : 'Creating account…'}
                  </>
                ) : mode === 'login' ? (
                  'Sign In'
                ) : (
                  'Create Account'
                )}
              </button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-teal-900/10 dark:border-teal-400/10" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="px-3 bg-[var(--color-canvas)] text-slate-400">or continue with</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="w-full h-11 rounded-lg text-sm font-semibold bg-white/70 dark:bg-slate-900/40 border border-teal-900/10 dark:border-teal-400/15 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-60 text-slate-700 dark:text-slate-200 flex items-center justify-center gap-3"
            >
              <GoogleIcon />
              Sign in with Google
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
