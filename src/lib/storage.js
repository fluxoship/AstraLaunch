const PREFIX = 'astra:'
const LEGACY_PREFIX = 'zyr:' // keys written before the AstraLaunch rename are still read

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key) ?? localStorage.getItem(LEGACY_PREFIX + key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    /* storage full or blocked: progress just won't persist locally */
  }
}

// playtime: { [gameId]: ms }   best: { [gameId]: score }
// saves: { [gameId]: { json: string, at: epochMs } }  (JSON string avoids Firestore nested-array limits)
export const emptyProgress = () => ({ playtime: {}, saves: {}, best: {} })

// Game ids that were renamed: fold old keys into the new id so no progress is lost.
const RENAMED = { 'zyr-strike': 'astra-strike' }

export function normalizeProgress(p) {
  const out = {
    playtime: { ...(p?.playtime || {}) },
    saves: { ...(p?.saves || {}) },
    best: { ...(p?.best || {}) },
  }
  for (const [from, to] of Object.entries(RENAMED)) {
    if (from in out.playtime) {
      out.playtime[to] = (out.playtime[to] || 0) + out.playtime[from]
      delete out.playtime[from]
      out.migrated = true
    }
    if (from in out.best) {
      out.best[to] = Math.max(out.best[to] || 0, out.best[from])
      delete out.best[from]
      out.migrated = true
    }
    if (from in out.saves) {
      if (!out.saves[to] || out.saves[from].at > out.saves[to].at) out.saves[to] = out.saves[from]
      delete out.saves[from]
      out.migrated = true
    }
  }
  return out
}
