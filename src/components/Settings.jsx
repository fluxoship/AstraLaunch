import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import { resetSettings, setSetting, useSettings } from '../lib/settings'
import { emptyProgress, write } from '../lib/storage'

function Switch({ id, checked, onChange, label, hint }) {
  return (
    <div className="setting-row">
      <label htmlFor={id} className="setting-text">
        <span>{label}</span>
        {hint && <small className="hint">{hint}</small>}
      </label>
      <label className="switch">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
      </label>
    </div>
  )
}

export default function Settings() {
  const { user, profile, displayName, signOut, openAuth, retrySync, syncing, syncError, cloud } = useApp()
  const s = useSettings()
  const signedIn = !!user && !!profile

  const resetGuest = () => {
    if (!window.confirm('Delete progress stored on this device? This cannot be undone.')) return
    write('progress:guest', emptyProgress())
    window.location.reload()
  }

  return (
    <section>
      <h1 className="page-title">Settings</h1>

      <div className="panel">
        <h2>Account</h2>
        <div className="setting-row">
          <span className="setting-text">
            <span>{signedIn ? displayName : 'Guest'}</span>
            <small className="hint">
              {signedIn ? 'Signed in. Progress syncs to your account.' : firebaseReady ? 'Progress is saved on this device only.' : 'Accounts are unavailable in this build.'}
            </small>
          </span>
          <span className="row nowrap">
            <a className="btn small" href="#/profile">Profile</a>
            {signedIn ? (
              <button className="btn small" onClick={signOut}>Sign out</button>
            ) : firebaseReady ? (
              <>
                <button className="btn small ghost" onClick={() => openAuth('signin')}>Sign in</button>
                <button className="btn small primary" onClick={() => openAuth('signup')}>Create account</button>
              </>
            ) : null}
          </span>
        </div>
        {cloud && (
          <div className="setting-row">
            <span className="setting-text">
              <span>Cloud sync</span>
              <small className={`hint ${syncError ? 'bad' : ''}`}>{syncError || (syncing ? 'Syncing...' : 'Up to date. Progress uploads automatically every few seconds.')}</small>
            </span>
            <button className="btn small" onClick={retrySync} disabled={syncing}>Sync now</button>
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Appearance</h2>
        <Switch
          id="set-sidebar"
          checked={!s.sidebarCollapsed}
          onChange={(on) => setSetting('sidebarCollapsed', !on)}
          label="Show sidebar labels"
          hint="Also toggled by clicking the Z logo at the top of the sidebar."
        />
        <div className="setting-row">
          <span className="setting-text">
            <span>Game card size</span>
            <small className="hint">How many cards fit per row in the library.</small>
          </span>
          <div className="seg" role="group" aria-label="Game card size">
            {[['s', 'Compact'], ['m', 'Default'], ['l', 'Large']].map(([id, label]) => (
              <button key={id} className={s.cardSize === id ? 'active' : ''} aria-pressed={s.cardSize === id} onClick={() => setSetting('cardSize', id)}>{label}</button>
            ))}
          </div>
        </div>
        <Switch id="set-stats" checked={s.showCardStats} onChange={(v) => setSetting('showCardStats', v)} label="Show playtime and best score on cards" />
        <Switch id="set-glow" checked={s.glow} onChange={(v) => setSetting('glow', v)} label="Neon glow effects" hint="Turn off for a flatter look or to save battery." />
      </div>

      <div className="panel">
        <h2>Data</h2>
        <div className="setting-row">
          <span className="setting-text">
            <span>Reset interface settings</span>
            <small className="hint">Restores sidebar, card size and effects to their defaults.</small>
          </span>
          <button className="btn small" onClick={resetSettings}>Reset</button>
        </div>
        {!signedIn && (
          <div className="setting-row">
            <span className="setting-text">
              <span>Delete local progress</span>
              <small className="hint">Removes playtime, saves and scores stored on this device.</small>
            </span>
            <button className="btn small danger" onClick={resetGuest}>Delete</button>
          </div>
        )}
      </div>
    </section>
  )
}
