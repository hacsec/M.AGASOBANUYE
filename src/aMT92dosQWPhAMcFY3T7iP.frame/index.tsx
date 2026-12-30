import React, { useEffect, useState } from 'react'
import { Eye, EyeOff, Loader2, Play, AlertCircle } from 'lucide-react'
import { IMG, type Nav } from '../shared/sinema/data'
import { authenticateUser, requestPasswordReset, resetPassword } from '../shared/sinema/api'
import type { ApiUser } from '../shared/sinema/api'

type AuthMode = 'login' | 'register' | 'forgot' | 'reset'
type Props = Partial<typeof args> & {
  onNav?: Nav
  onAuthed?: (user: ApiUser) => void
  resetToken?: string
}

export default function LoginRegister(props: Props) {
  const { mode: initialMode, state, onNav, onAuthed, resetToken } = { ...args, ...props }
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(state === 'loading')
  const [error, setError] = useState(state === 'error' ? 'That email and password don’t match an account.' : '')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    setMode(initialMode)
    setError('')
    setNotice('')
  }, [initialMode])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setNotice('')

    if (mode !== 'reset' && !/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.')
    if (mode === 'register' && name.trim().length < 2) return setError('Enter your full name.')
    if (mode === 'register' || mode === 'reset') {
      if (pw.length < 10) return setError('Password must be at least 10 characters.')
      if (pw !== confirmPassword) return setError('Passwords do not match.')
    }
    if (mode === 'login' && pw.length < 1) return setError('Enter your password.')
    if (mode === 'reset' && !resetToken) return setError('This password reset link is invalid or expired.')

    setBusy(true)
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email)
        setNotice('If that email belongs to an account, password reset instructions will be sent.')
        return
      }
      if (mode === 'reset') {
        await resetPassword(resetToken, pw)
        setMode('login')
        setPw('')
        setConfirmPassword('')
        setNotice('Password reset. Sign in with your new password.')
        return
      }

      const user = await authenticateUser(mode, {
        email,
        password: pw,
        ...(mode === 'register' ? { fullName: name.trim() } : {}),
      }, rememberMe)
      onAuthed?.(user)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to sign in.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-full overflow-hidden bg-ink text-white">
      <img src={IMG.ironSavanna} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
      <div className="absolute inset-0 bg-ink/60" />

      <div className="relative flex min-h-[900px] flex-col px-4 py-6 sm:px-10">
        <button onClick={() => onNav?.({ to: 'home' })} className="flex w-fit items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-red"><Play className="h-4 w-4 fill-white" /></span>
          <span className="font-display text-[28px] leading-none tracking-wide">M.AGASOBANUYE</span>
        </button>

        <div className="flex flex-1 items-center justify-center py-10">
          <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-black/80 p-7 ring-1 ring-white/10 backdrop-blur sm:p-10">
            <h1 className="text-3xl font-bold">{headingFor(mode)}</h1>
            <p className="mt-2 text-sm text-muted">{descriptionFor(mode)}</p>

            {error && (
              <p role="alert" className="mt-5 flex items-start gap-2 rounded-lg bg-red/15 px-3 py-2.5 text-sm text-white ring-1 ring-red/40">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red" /> {error}
              </p>
            )}
            {notice && <p role="status" className="mt-5 rounded-lg bg-white/10 px-3 py-2.5 text-sm text-white">{notice}</p>}

            <div className="mt-6 space-y-4">
              {mode === 'register' && (
                <Field label="Full name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Aline Uwase" autoComplete="name" className={INPUT} /></Field>
              )}
              {mode !== 'reset' && (
                <Field label="Email"><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className={INPUT} /></Field>
              )}
              {(mode === 'login' || mode === 'register' || mode === 'reset') && (
                <>
                  <Field label={mode === 'reset' ? 'New password' : 'Password'}>
                    <div className="relative">
                      <input type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder={mode === 'login' ? 'Your password' : 'At least 10 characters'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={INPUT + ' pr-11'} />
                      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-dim hover:text-white" aria-label="Toggle password">
                        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </Field>
                  {mode === 'reset' && (
                    <Field label="Confirm new password"><input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" className={INPUT} /></Field>
                  )}
                </>
              )}
            </div>

            {mode === 'login' && (
              <div className="mt-4 flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-muted"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="accent-[#e50914]" /> Remember me</label>
                <button type="button" onClick={() => { setMode('forgot'); setError(''); setNotice('') }} className="text-muted hover:text-white">Forgot password?</button>
              </div>
            )}

            <button disabled={busy} className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-red py-3 font-semibold transition-colors duration-150 hover:bg-red-deep disabled:opacity-70">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? busyLabel(mode) : actionLabel(mode)}
            </button>

            <p className="mt-6 text-center text-sm text-muted">
              {(mode === 'forgot' || mode === 'reset') ? (
                <button type="button" onClick={() => { setMode('login'); setError(''); setNotice('') }} className="font-semibold text-white hover:underline">
                  Back to log in
                </button>
              ) : (
                <>
                  {mode === 'login' ? 'New to M.AGASOBANUYE?' : 'Already have an account?'}{' '}
                  <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setNotice('') }} className="font-semibold text-white hover:underline">
                    {mode === 'login' ? 'Register now' : 'Log in'}
                  </button>
                </>
              )}
            </p>
            <p className="mt-4 text-center text-xs text-dim">Your account is securely verified by the M.AGASOBANUYE service.</p>
          </form>
        </div>
      </div>
    </div>
  )
}

export const args = {
  mode: 'login' as AuthMode,
  state: 'default',
}

export const argTypes = {
  mode: { control: 'radio', options: ['login', 'register', 'forgot', 'reset'] },
  state: { control: 'radio', options: ['default', 'loading', 'error'] },
}

const INPUT = 'w-full rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm placeholder:text-dim focus:border-white/50 focus:outline-none'

function headingFor(mode: AuthMode) {
  if (mode === 'register') return 'Create your account'
  if (mode === 'forgot') return 'Reset your password'
  if (mode === 'reset') return 'Choose a new password'
  return 'Welcome back'
}

function descriptionFor(mode: AuthMode) {
  if (mode === 'register') return 'Stream movies, series and Agasobanuye on every device.'
  if (mode === 'forgot') return 'Enter your email and we’ll send a password reset link if an account exists.'
  if (mode === 'reset') return 'Choose a new password for your account.'
  return 'Log in to continue watching where you left off.'
}

function actionLabel(mode: AuthMode) {
  if (mode === 'register') return 'Create account'
  if (mode === 'forgot') return 'Send reset link'
  if (mode === 'reset') return 'Reset password'
  return 'Log in'
}

function busyLabel(mode: AuthMode) {
  if (mode === 'register') return 'Creating account…'
  if (mode === 'forgot') return 'Sending reset link…'
  if (mode === 'reset') return 'Resetting password…'
  return 'Logging in…'
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}
