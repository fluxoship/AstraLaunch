import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './AppContext'
import { ACHIEVEMENTS } from '../lib/achievements'
import { read, write } from '../lib/storage'
import { getAchievements, saveAchievements, subscribeFriendships } from '../services/db'

const Ctx = createContext(null)
export function useAchievements() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAchievements must be used inside <AchievementsProvider>')
  return v
}

const empty = () => ({ unlocked: {}, flags: { played: {}, feedback: false } })

const clean = (raw) => ({
  unlocked: { ...(raw?.unlocked || {}) },
  flags: { played: { ...(raw?.flags?.played || {}) }, feedback: !!raw?.flags?.feedback },
})

const merge = (a, b) => {
  const out = clean(a)
  for (const [id, at] of Object.entries(b.unlocked)) out.unlocked[id] = Math.min(out.unlocked[id] || at, at)
  Object.assign(out.flags.played, b.flags.played)
  out.flags.feedback = out.flags.feedback || b.flags.feedback
  return out
}

const keyFor = (uid) => `achievements:${uid || 'guest'}`

export function AchievementsProvider({ children }) {
  const { user, cloud, progress, totalPlaytime } = useApp()
  const uid = cloud ? user.uid : null
  // The key being worked on. Signed-in-but-still-loading counts as not ready, so a half-synced
  // account never unlocks (or toasts) anything.
  const ready = !user || cloud

  const [state, setState] = useState(() => clean(read(keyFor(null), null)))
  const [loadedKey, setLoadedKey] = useState(() => keyFor(null))
  const [friends, setFriends] = useState(null)
  const [queue, setQueue] = useState([])
  const stateRef = useRef(state)
  stateRef.current = state
  const dirty = useRef(false)

  /* ----- load for the current identity ----- */
  useEffect(() => {
    if (!ready) return undefined
    const key = keyFor(uid)
    let off = false
    const local = clean(read(key, null))
    if (!uid) {
      setState(local)
      setLoadedKey(key)
      return undefined
    }
    ;(async () => {
      let remote = null
      try {
        remote = await getAchievements(uid)
      } catch {
        /* offline or rules not published: fall back to the device copy */
      }
      if (off) return
      // Guest achievements earned on this device move into the account on first sign-in.
      const guest = clean(read(keyFor(null), null))
      const merged = merge(merge(clean(remote), local), guest)
      write(keyFor(null), empty())
      dirty.current = true
      setState(merged)
      setLoadedKey(key)
    })()
    return () => { off = true }
  }, [uid, ready])

  /* ----- accepted friend count (only while signed in) ----- */
  useEffect(() => {
    if (!uid) {
      setFriends(null)
      return undefined
    }
    return subscribeFriendships(
      uid,
      (rows) => setFriends(rows.filter((r) => r.status === 'accepted').length),
      () => {},
    )
  }, [uid])

  /* ----- context for the rules ----- */
  const playedIds = useMemo(() => {
    const ids = new Set(Object.keys(state.flags.played))
    for (const [id, ms] of Object.entries(progress.playtime)) if (ms > 0) ids.add(id)
    return [...ids]
  }, [state.flags.played, progress.playtime])

  const googleLinked = !!user?.providerData?.some((p) => p.providerId === 'google.com')

  const ctx = useMemo(
    () => ({
      googleLinked,
      friends,
      feedbackSent: state.flags.feedback,
      playedIds,
      best: progress.best,
      totalPlaytime,
    }),
    [googleLinked, friends, state.flags.feedback, playedIds, progress.best, totalPlaytime],
  )

  const items = useMemo(
    () =>
      ACHIEVEMENTS.map((a) => {
        const raw = a.value(ctx)
        const value = raw == null ? 0 : Math.min(raw, a.target)
        const at = state.unlocked[a.id] || 0
        return { ...a, known: raw != null, raw, value, pct: Math.round((value / a.target) * 100), unlocked: !!at, at }
      }),
    [ctx, state.unlocked],
  )

  /* ----- unlock ----- */
  useEffect(() => {
    if (loadedKey !== keyFor(uid) || !ready) return
    const fresh = items.filter((i) => i.known && !i.unlocked && i.raw >= i.target)
    if (!fresh.length) return
    const now = Date.now()
    dirty.current = true
    setState((s) => {
      const next = clean(s)
      for (const f of fresh) next.unlocked[f.id] = now
      return next
    })
    setQueue((q) => [...q, ...fresh.map((f) => ({ id: f.id, title: f.title, desc: f.desc, icon: f.icon, key: `${f.id}-${now}` }))])
  }, [items, loadedKey, uid, ready])

  /* ----- persist ----- */
  useEffect(() => {
    if (loadedKey !== keyFor(uid)) return undefined
    write(keyFor(uid), state)
    if (!uid || !dirty.current) return undefined
    const t = setTimeout(() => {
      dirty.current = false
      saveAchievements(uid, stateRef.current).catch(() => { dirty.current = true })
    }, 800)
    return () => clearTimeout(t)
  }, [state, loadedKey, uid])

  /* ----- events from the app ----- */
  const markPlayed = useCallback((gameId) => {
    if (!gameId || stateRef.current.flags.played[gameId]) return
    setState((s) => {
      if (s.flags.played[gameId]) return s
      const next = clean(s)
      next.flags.played[gameId] = Date.now()
      return next
    })
  }, [])

  const recordFeedback = useCallback(() => {
    setState((s) => {
      if (s.flags.feedback) return s
      const next = clean(s)
      next.flags.feedback = true
      return next
    })
  }, [])

  const dismissToast = useCallback((key) => setQueue((q) => q.filter((t) => t.key !== key)), [])

  const value = useMemo(
    () => ({
      items,
      total: items.length,
      unlockedCount: items.filter((i) => i.unlocked).length,
      toast: queue[0] || null,
      dismissToast,
      markPlayed,
      recordFeedback,
    }),
    [items, queue, dismissToast, markPlayed, recordFeedback],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
