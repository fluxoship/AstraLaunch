import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { firebaseReady, missingVars } from '../firebase'
import { isUsernameAvailable } from '../services/db'
import { validateUsername } from '../lib/format'

// Live availability check for a username field.
function useAvailability(username, enabled) {
  const [state, setState] = useState('idle') // idle | invalid | checking | free | taken | unknown
  useEffect(() => {
    if (!enabled || !username) {
      setState('idle')
      return undefined
    }
    if (validateUsername(username)) {
      setState('invalid')
      return undefined
    }
    setState('checking')
    let off = false
    const t = setTimeout(async () => {
      try {
        const ok = await isUsernameAvailable(username)
        if (!off) setState(ok ? 'free' : 'taken')
      } catch {
        if (!off) setState('unknown') // rules not published yet; final check happens on submit
      }
    }, 400)
    return () => {
      off = true
      clearTimeout(t)
    }
  }, [username, enabled])
  return state
}

function UsernameField({ value, onChange, state, autoFocus }) {
  const msg = {
    invalid: ['bad', validateUsername(value)],
    checking: ['', 'Checking...'],
    free: ['ok', 'Available'],
    taken: ['bad', 'That username is taken.'],
    unknown: ['', 'Could not check right now. We will verify when you continue.'],
  }[state]
  return (
    <label className="field">
      Username
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\s/g, ''))}
        maxLength={16}
        autoComplete="username"
        autoFocus={autoFocus}
        placeholder="Pick a display name"
      />
      <span className={`hint ${msg?.[0] || ''}`} aria-live="polite">{msg?.[1] || 'This is the name other players see.'}</span>
    </label>
  )
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    if (!onClose) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          {onClose && <button className="btn ghost small" onClick={onClose} aria-label="Close">Close</button>}
        </div>
        {children}
      </div>
    </div>
  )
}

function AuthInner({ initialMode }) {
  const { closeAuth, signUp, signIn, googleSignIn, resetPassword, guestName, setGuestName } = useApp()
  const [mode, setMode] = useState(initialMode) // signup | signin | reset
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [guest, setGuest] = useState(guestName)
  const avail = useAvailability(username, firebaseReady && mode === 'signup')

  const usernameOk = avail === 'free' || avail === 'unknown'

  const run = async (fn, done) => {
    setError('')
    setInfo('')
    setBusy(true)
    try {
      await fn()
      done?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!firebaseReady) {
    return (
      <Modal title="Accounts are not set up" onClose={closeAuth}>
        <p>
          This build has no Firebase configuration, so sign-in is unavailable. Missing: <code>{missingVars.join(', ')}</code>.
        </p>
        <p>You can still play. Progress is stored on this device, under a local name:</p>
        <label className="field">
          Local display name
          <input value={guest} onChange={(e) => setGuest(e.target.value)} maxLength={16} placeholder="Guest" />
        </label>
        <button className="btn primary" onClick={() => { setGuestName(guest); closeAuth() }}>Save and keep playing</button>
      </Modal>
    )
  }

  const submit = (e) => {
    e.preventDefault()
    if (mode === 'signup') run(() => signUp(username, email, password), closeAuth)
    else if (mode === 'signin') run(() => signIn(email, password), closeAuth)
    else run(() => resetPassword(email), () => setInfo('Check your inbox for a reset link.'))
  }

  const title = { signup: 'Create your account', signin: 'Sign in', reset: 'Reset password' }[mode]

  return (
    <Modal title={title} onClose={closeAuth}>
      <form onSubmit={submit} className="stack">
        {mode === 'signup' && <UsernameField value={username} onChange={setUsername} state={avail} autoFocus />}

        <fieldset disabled={busy || (mode === 'signup' && !usernameOk)} className="stack">
          <label className="field">
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          {mode !== 'reset' && (
            <label className="field">
              Password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                minLength={6}
                required
              />
            </label>
          )}
          <button className="btn primary" type="submit">
            {busy ? 'Working...' : mode === 'signup' ? 'Create account' : mode === 'signin' ? 'Sign in' : 'Send reset link'}
          </button>
        </fieldset>

        {mode !== 'reset' && (
          <>
            <div className="divider"><span>or</span></div>
            <button
              type="button"
              className="btn"
              disabled={busy || (mode === 'signup' && !usernameOk)}
              onClick={() => run(() => googleSignIn(mode === 'signup' ? username : ''), closeAuth)}
            >
              Continue with Google
            </button>
          </>
        )}

        {error && <p className="hint bad" role="alert">{error}</p>}
        {info && <p className="hint ok" role="status">{info}</p>}
      </form>

      <div className="modal-foot">
        {mode === 'signup' && <button className="link" onClick={() => setMode('signin')}>Already have an account? Sign in</button>}
        {mode === 'signin' && (
          <>
            <button className="link" onClick={() => setMode('signup')}>New here? Create an account</button>
            <button className="link" onClick={() => setMode('reset')}>Forgot password?</button>
          </>
        )}
        {mode === 'reset' && <button className="link" onClick={() => setMode('signin')}>Back to sign in</button>}
      </div>
      <p className="hint">Your guest progress on this device is added to your account when you sign in.</p>
    </Modal>
  )
}

export function AuthModal() {
  const { authModal } = useApp()
  if (!authModal) return null
  return <AuthInner key={authModal} initialMode={authModal} />
}

// Shown after sign-in (for example with Google) when the account has no username yet.
export function UsernameModal() {
  const { needsUsername, chooseUsername, signOut } = useApp()
  const [username, setUsername] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const avail = useAvailability(username, needsUsername)
  if (!needsUsername) return null

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await chooseUsername(username)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Choose your username">
      <form onSubmit={submit} className="stack">
        <UsernameField value={username} onChange={setUsername} state={avail} autoFocus />
        <button className="btn primary" disabled={busy || !(avail === 'free' || avail === 'unknown')}>
          {busy ? 'Saving...' : 'Save username'}
        </button>
        {error && <p className="hint bad" role="alert">{error}</p>}
      </form>
      <div className="modal-foot">
        <button className="link" onClick={signOut}>Sign out instead</button>
      </div>
    </Modal>
  )
}
