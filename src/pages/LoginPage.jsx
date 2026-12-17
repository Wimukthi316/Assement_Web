import { useState } from 'react'
import { Mail, Lock, Loader2, AlertCircle, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}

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
      /* authError */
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
      /* authError */
    } finally {
      setSubmitting(false)
    }
  }

  const displayError = localError || authError

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_0.95fr]">
      {/* Ink brand plane */}
      <aside className="relative hidden lg:flex flex-col justify-between bg-[#0a0a0b] text-[#fafafa] px-12 xl:px-16 py-12 overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 80% 60% at 20% 20%, rgba(96,165,250,0.25), transparent 55%), radial-gradient(ellipse 50% 40% at 90% 80%, rgba(74,222,128,0.12), transparent 50%)',
          }}
        />
        <div className="relative anim-fade">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-400">
            Season operations
          </p>
        </div>

        <div className="relative max-w-xl anim-rise">
          <p className="brand-word text-[clamp(3.5rem,6vw,5.5rem)] text-white">
            AssignTrack
          </p>
          <p className="mt-6 text-lg text-zinc-400 leading-relaxed max-w-md font-medium">
            A calm ledger for clients, modules, and subcontractor payouts —
            settle seasons without the spreadsheet chaos.
          </p>
          <div className="mt-10 flex gap-8 text-sm text-zinc-500">
            <div>
              <p className="font-display text-2xl text-white">Paid</p>
              <p className="mt-1 text-xs uppercase tracking-wider">Settlement clarity</p>
            </div>
            <div className="w-px bg-zinc-800" />
            <div>
              <p className="font-display text-2xl text-white">Modules</p>
              <p className="mt-1 text-xs uppercase tracking-wider">Client clusters</p>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-zinc-600">Protected with Firebase Authentication</p>
      </aside>

      {/* Form plane */}
      <section className="relative app-shell flex flex-col">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10">
          <ThemeToggle />
        </div>

        <div className="flex-1 flex items-center justify-center px-5 py-16 sm:px-10">
          <div className="w-full max-w-[380px] anim-rise">
            <div className="lg:hidden mb-10">
              <p className="brand-word text-4xl text-[var(--color-ink)]">AssignTrack</p>
              <p className="text-sm text-[var(--color-mute)] mt-2">
                Assignment & subcontractor management
              </p>
            </div>

            <p className="label-caps !mb-2">Account</p>
            <h1 className="font-display text-4xl text-[var(--color-ink)] leading-none">
              {mode === 'login' ? 'Sign in' : 'Join the desk'}
            </h1>
            <p className="text-sm text-[var(--color-mute)] mt-3">
              {mode === 'login'
                ? 'Continue where you left your season.'
                : 'Create an account to start tracking work.'}
            </p>

            <div className="mt-8 flex gap-6 border-b border-[var(--color-line)]">
              {['login', 'signup'].map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchMode(id)}
                  disabled={submitting}
                  className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-colors ${
                    mode === id
                      ? 'border-[var(--color-ink)] text-[var(--color-ink)]'
                      : 'border-transparent text-[var(--color-mute)] hover:text-[var(--color-ink-soft)]'
                  }`}
                >
                  {id === 'login' ? 'Sign In' : 'Sign Up'}
                </button>
              ))}
            </div>

            <div className="mt-6 space-y-4">
              {sessionExpired && !displayError && (
                <div className="flex gap-2.5 rounded-lg border border-orange-200 dark:border-orange-900/50 bg-orange-50 dark:bg-orange-950/40 px-3.5 py-3">
                  <AlertCircle size={16} className="text-orange-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-orange-800 dark:text-orange-200">
                    Session expired after 30 minutes idle. Please sign in again.
                  </p>
                </div>
              )}
              {displayError && (
                <div className="flex gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3">
                  <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-rose-700 dark:text-rose-300">{displayError}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label className="label-caps">Full name</label>
                    <div className="relative">
                      <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-mute)]" />
                      <input
                        className="field !pl-10"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your name"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="label-caps">Email</label>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-mute)]" />
                    <input
                      className="field !pl-10"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      disabled={submitting}
                    />
                  </div>
                </div>
                <div>
                  <label className="label-caps">Password</label>
                  <div className="relative">
                    <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-mute)]" />
                    <input
                      className="field !pl-10"
                      type="password"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={submitting}
                    />
                  </div>
                </div>

                <button type="submit" disabled={submitting} className="btn-primary w-full h-11">
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      {mode === 'login' ? 'Signing in…' : 'Creating…'}
                    </>
                  ) : mode === 'login' ? (
                    'Sign In'
                  ) : (
                    'Create Account'
                  )}
                </button>
              </form>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--color-line)]" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                  <span className="px-3 bg-[var(--color-bg)] text-[var(--color-mute)]">or</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting}
                className="btn-ghost w-full h-11"
              >
                <GoogleIcon />
                Continue with Google
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
