import { useMemo, useSyncExternalStore } from 'react'

// Clean-URL router built on the History API.
//
// - App routes (/, /game/:id, /play/:id, /achievements ...) are handled in the browser.
// - Anything else is left to the server, so standalone static pages in public/<name>/index.html
//   keep working at /<name>. Unknown paths fall through to the custom 404 screen.
// - Old hash links (#/play/zyr-strike) are converted to clean paths on load.

export const APP_ROUTES = [
  'hub', 'game', 'play', 'leaderboards', 'friends', 'profile', 'feedback', 'settings', 'achievements', 'updates',
]

// Game ids that were renamed. Old links and saved data keep working.
export const LEGACY_GAME_IDS = { 'zyr-strike': 'astra-strike' }

const ROOM_RE = /^[A-HJ-NP-Z2-9]{5}$/
const EVENT = 'astra:navigate'

function fixLegacy(path) {
  let out = path
  for (const [from, to] of Object.entries(LEGACY_GAME_IDS)) out = out.split(from).join(to)
  return out
}

// Runs once at startup: #/play/x?y -> /play/x?y, and renamed game ids.
function normalizeLocation() {
  if (typeof window === 'undefined') return
  const { hash, pathname, search } = window.location
  let next = null
  if (hash.startsWith('#/')) next = fixLegacy(hash.slice(1))
  else if (fixLegacy(pathname) !== pathname) next = fixLegacy(pathname) + search
  if (next) window.history.replaceState(null, '', next)
}
normalizeLocation()

const subscribe = (cb) => {
  window.addEventListener('popstate', cb)
  window.addEventListener(EVENT, cb)
  return () => {
    window.removeEventListener('popstate', cb)
    window.removeEventListener(EVENT, cb)
  }
}
const snapshot = () => window.location.pathname + window.location.search

export function navigate(to, { replace = false } = {}) {
  const target = fixLegacy(to)
  if (target !== snapshot()) {
    window.history[replace ? 'replaceState' : 'pushState'](null, '', target)
    window.dispatchEvent(new Event(EVENT))
  }
  window.scrollTo(0, 0)
}

export const isAppPath = (pathname) => {
  const first = pathname.split('/').filter(Boolean)[0]
  return !first || APP_ROUTES.includes(first)
}

// Intercepts clicks on same-origin links that point at app routes. Links to static pages
// (public/<name>/index.html) are not intercepted, so the browser loads them normally.
export function installLinkInterceptor() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
    const url = new URL(a.href, window.location.href)
    if (url.origin !== window.location.origin || !isAppPath(url.pathname)) return
    e.preventDefault()
    navigate(url.pathname + url.search)
  })
}

export function useRoute() {
  const loc = useSyncExternalStore(subscribe, snapshot, () => '/')
  return useMemo(() => {
    const [path, qs = ''] = loc.split('?')
    const q = new URLSearchParams(qs)
    const code = (q.get('room') || '').toUpperCase()
    const room = ROOM_RE.test(code)
      ? { code, mode: q.get('mode') === 'coop' ? 'coop' : 'duel', role: q.get('role') === 'host' ? 'host' : 'guest' }
      : null
    return { segs: path.split('/').filter(Boolean), room, path }
  }, [loc])
}
