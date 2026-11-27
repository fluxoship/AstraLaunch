import { firebaseReady, initError, missingVars } from '../firebase'
import { useApp } from '../context/AppContext'

export function Logo({ size = 26 }) {
  return (
    <span className="logo" style={{ fontSize: size }} aria-label="ZyrLaunch">
      <span className="zyr">Zyr</span>
      <span className="launch">Launch</span>
    </span>
  )
}

// Shown instead of crashing when Firebase env vars are missing or invalid.
export function ConfigBanner() {
  if (firebaseReady) return null
  return (
    <div className="banner warn" role="alert">
      <strong>Cloud features are off.</strong>{' '}
      {initError ? (
        <span>Firebase failed to start: {initError}</span>
      ) : (
        <span>
          Missing or placeholder environment variables: <code>{missingVars.join(', ')}</code>.
        </span>
      )}{' '}
      Games still work and progress saves on this device. To enable accounts, sync, leaderboards, friends and chat, set
      these in <code>.env.local</code> (or Cloudflare Pages environment variables) and rebuild.
    </div>
  )
}

export function SyncBanner() {
  const { syncError, syncing, retrySync, user } = useApp()
  if (syncError) {
    return (
      <div className="banner err" role="alert">
        <span>{syncError}</span>
        {user && <button className="btn small" onClick={retrySync}>Retry sync</button>}
      </div>
    )
  }
  if (syncing) return <div className="banner info" role="status">Syncing your progress...</div>
  return null
}
