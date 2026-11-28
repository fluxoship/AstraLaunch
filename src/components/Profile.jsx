import { useState } from 'react'
import { GAMES } from '../games'
import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import { fmtDuration, isSyntheticEmail } from '../lib/format'

export default function Profile() {
  const {
    user, profile, displayName, progress, totalPlaytime, totalScore, signOut, openAuth, guestName, setGuestName,
  } = useApp()
  const [name, setName] = useState(guestName)
  const [saved, setSaved] = useState(false)
  const signedIn = !!user && !!profile

  return (
    <section>
      <h1 className="page-title">{displayName}</h1>
      <div className="panel">
        <div className="stat-grid">
          <div><small>Total time played</small><b>{fmtDuration(totalPlaytime)}</b></div>
          <div><small>Combined best scores</small><b>{totalScore}</b></div>
          <div><small>Storage</small><b>{signedIn ? 'Cloud account' : 'This device'}</b></div>
        </div>

        {signedIn ? (
          <div className="row">
            {user.email && !isSyntheticEmail(user.email) && <span className="hint">Signed in as {user.email}</span>}
            <button className="btn" onClick={signOut}>Sign out</button>
          </div>
        ) : (
          <div className="stack">
            <label className="field">
              Local display name
              <div className="row nowrap">
                <input value={name} onChange={(e) => { setName(e.target.value); setSaved(false) }} maxLength={16} placeholder="Guest" />
                <button className="btn" onClick={() => { setGuestName(name); setSaved(true) }}>Save</button>
              </div>
              {saved && <span className="hint ok">Saved.</span>}
            </label>
            {firebaseReady ? (
              <div className="row">
                <button className="btn primary" onClick={() => openAuth('signup')}>Create account</button>
                <button className="btn" onClick={() => openAuth('signin')}>Sign in</button>
                <span className="hint">Your guest progress moves to your account automatically.</span>
              </div>
            ) : (
              <p className="hint">Accounts are unavailable until Firebase is configured for this build.</p>
            )}
          </div>
        )}
      </div>

      <div className="panel">
        <h2>By game</h2>
        <table className="table">
          <thead><tr><th>Game</th><th>Time played</th><th>Best score</th></tr></thead>
          <tbody>
            {GAMES.map((g) => (
              <tr key={g.id}>
                <td><a href={`#/play/${g.id}`}>{g.title}</a></td>
                <td>{fmtDuration(progress.playtime[g.id] || 0)}</td>
                <td>{g.scored ? progress.best[g.id] || 0 : 'n/a'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
