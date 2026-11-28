import { Logo } from './Banners'
import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import { fmtDuration } from '../lib/format'

const LINKS = [
  ['hub', '#/', 'Hub'],
  ['leaderboards', '#/leaderboards', 'Leaderboards'],
  ['friends', '#/friends', 'Friends'],
]

export default function Header({ route }) {
  const { user, profile, displayName, totalPlaytime, openAuth, authReady } = useApp()
  const signedIn = !!user && !!profile

  return (
    <header className="topbar">
      <a className="brand" href="#/" aria-label="ZyrLaunch home"><Logo /></a>
      <nav className="nav" aria-label="Main">
        {LINKS.map(([id, href, label]) => (
          <a key={id} href={href} className={route === id || (id === 'hub' && (route === 'play' || route === 'game')) ? 'active' : ''}>
            {label}
          </a>
        ))}
      </nav>
      <div className="acct">
        {signedIn || !firebaseReady || !!user ? (
          <a className="chip user" href="#/profile" title="Open your profile">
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
