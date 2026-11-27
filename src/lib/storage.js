const PREFIX = 'zyr:'

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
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

export const normalizeProgress = (p) => ({
  playtime: { ...(p?.playtime || {}) },
  saves: { ...(p?.saves || {}) },
  best: { ...(p?.best || {}) },
})
