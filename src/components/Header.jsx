import { Logo } from './Banners'
import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import { fmtDuration } from '../lib/format'

// Slim top bar: sync status on the left, account actions on the right.
// Navigation lives in the sidebar (the brand shows here only on small screens).
export default function Header() {
  const { user, profile, displayName, totalPlaytime, openAuth, authReady } = useApp()
  const signedIn = !!user && !!profile
  const [tone, label] = !firebaseReady
    ? ['off', 'Offline mode']
    : signedIn
      ? ['on', 'Cloud sync on']
      : ['guest', 'Guest: saved on this device']

  return (
    <header className="topbar">
      <a className="brand-mobile" href="/" aria-label="AstraLaunch home"><Logo size={22} /></a>
      <span className={`status-chip ${tone}`}><i aria-hidden="true" />{label}</span>
      <div className="acct">
        {signedIn || !firebaseReady || !!user ? (
          <a className="chip user" href="/profile" title="Open your profile">
            <b>{displayName}</b>
            <span>{fmtDuration(totalPlaytime)} played</span>
          </a>
        ) : authReady ? (
          <>
            <button className="btn ghost" onClick={() => openAuth('signin')}>Sign in</button>
            <button className="btn primary" onClick={() => openAuth('signup')}>Create account</button>
          </>
        ) : null}
      </div>
    </header>
  )
}
