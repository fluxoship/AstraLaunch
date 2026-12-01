export function fmtDuration(ms = 0) {
  const s = Math.floor(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

export function fmtClock(ms = 0) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function validateUsername(name) {
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name || '')) {
    return 'Use 3 to 16 letters, numbers or underscores.'
  }
  return ''
}

export function timeOf(ts) {
  const ms = ts?.toMillis ? ts.toMillis() : typeof ts === 'number' ? ts : Date.now()
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// Username + password sign-in is mapped to a synthetic email for Firebase Auth.
// Do NOT rename this domain: existing accounts were created with it and could not sign in.
export const EMAIL_DOMAIN = 'zyrlaunch.local'
export const usernameToEmail = (username) => `${username.toLowerCase()}@${EMAIL_DOMAIN}`
export const isSyntheticEmail = (email) => !!email && email.endsWith(`@${EMAIL_DOMAIN}`)
