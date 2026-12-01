import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth'
import { auth, firebaseReady, googleProvider } from '../firebase'
import * as svc from '../services/db'
import { emptyProgress, normalizeProgress, read, write } from '../lib/storage'
import { usernameToEmail, validateUsername } from '../lib/format'
import { authMessage, cloudMessage } from '../lib/errors'

const Ctx = createContext(null)

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp must be used inside <AppProvider>')
  return v
}

const hasData = (p) =>
  Object.keys(p.playtime).length + Object.keys(p.saves).length + Object.keys(p.best).length > 0

const sum = (obj) => Object.values(obj).reduce((a, b) => a + b, 0)
const totalsOf = (p) => ({ totalPlaytime: sum(p.playtime), totalScore: sum(p.best) })

// Merge guest progress into cloud progress when a guest signs in.
function mergeProgress(cloud, guest) {
  const out = normalizeProgress(cloud)
  for (const [g, ms] of Object.entries(guest.playtime)) out.playtime[g] = (out.playtime[g] || 0) + ms
  for (const [g, s] of Object.entries(guest.saves)) {
    if (!out.saves[g] || s.at > out.saves[g].at) out.saves[g] = s
  }
  for (const [g, v] of Object.entries(guest.best)) out.best[g] = Math.max(out.best[g] || 0, v)
  return out
}

const loadGuest = () => normalizeProgress(read('progress:guest', null))

export function AppProvider({ children }) {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(!firebaseReady)
  const [profile, setProfile] = useState(null)
  const [needsUsername, setNeedsUsername] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState('')
  const [guestName, setGuestNameState] = useState(() => read('guestName', ''))
  const [progress, setProgress] = useState(loadGuest)
  const [authModal, setAuthModal] = useState(null) // null | 'signup' | 'signin'

  const progressRef = useRef(progress)
  progressRef.current = progress
  const userRef = useRef(null)
  userRef.current = user
  const profileRef = useRef(null)
  profileRef.current = profile
  const dirty = useRef(false)
  const hydrated = useRef(false)
  const hydrateKey = useRef(null)
  const signupName = useRef(null)

  /* ----- progress mutations (always cached locally for guests) ----- */

  const mutate = useCallback((fn) => {
    dirty.current = true
    setProgress((p) => fn(p))
  }, [])

  const addPlaytime = useCallback(
    (gameId, ms) => {
      if (!gameId || !(ms > 0)) return
      mutate((p) => ({ ...p, playtime: { ...p.playtime, [gameId]: (p.playtime[gameId] || 0) + ms } }))
    },
    [mutate],
  )

  const saveGame = useCallback(
    (gameId, data) => {
      mutate((p) => ({
        ...p,
        saves: { ...p.saves, [gameId]: { json: JSON.stringify(data), at: Date.now() } },
      }))
    },
    [mutate],
  )

  const getSave = useCallback((gameId) => {
    const s = progressRef.current.saves[gameId]
    if (!s) return null
    try {
      return JSON.parse(s.json)
    } catch {
      return null
    }
  }, [])

  const getBest = useCallback((gameId) => progressRef.current.best[gameId] || 0, [])

  // Returns true when the score is a new personal best.
  const submitScore = useCallback(
    (gameId, rawScore) => {
      const score = Math.max(0, Math.round(rawScore))
      if (score <= (progressRef.current.best[gameId] || 0)) return false
      mutate((p) => ({ ...p, best: { ...p.best, [gameId]: score } }))
      const u = userRef.current
      const pr = profileRef.current
      if (u && pr && hydrated.current) svc.submitScore(u.uid, pr.username, gameId, score).catch(() => {})
      return true
    },
    [mutate],
  )

  /* ----- guest persistence ----- */

  useEffect(() => {
    if (!user) write('progress:guest', progress)
  }, [progress, user])

  /* ----- cloud sync ----- */

  const flush = useCallback(async () => {
    const u = userRef.current
    const pr = profileRef.current
    if (!dirty.current || !hydrated.current || !u || !pr) return
    dirty.current = false
    try {
      const p = progressRef.current
      await svc.saveCloudProgress(u.uid, p, totalsOf(p))
      setSyncError('')
    } catch (e) {
      dirty.current = true
      setSyncError(cloudMessage(e))
    }
  }, [])

  useEffect(() => {
    if (!user || !profile) return undefined
    const timer = setInterval(flush, 6000)
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [user, profile, flush])

  const finishHydrate = useCallback(async (u, prof) => {
    const cloud = await svc.getCloudProgress(u.uid)
    const guest = progressRef.current // still the guest's progress at this point
    if (cloud.migrated) {
      // Data saved under a renamed game id (Zyr Strike -> Astra Strike): rewrite it and
      // republish the personal best under the new leaderboard.
      dirty.current = true
      const s = cloud.best['astra-strike'] || 0
      if (s > 0) svc.submitScore(u.uid, prof.username, 'astra-strike', s).catch(() => {})
    }
    let merged = cloud
    if (hasData(guest)) {
      merged = mergeProgress(cloud, guest)
      write('progress:guest', emptyProgress())
      dirty.current = true
      for (const [g, s] of Object.entries(merged.best)) {
        if (s > (cloud.best[g] || 0)) svc.submitScore(u.uid, prof.username, g, s).catch(() => {})
      }
    }
    progressRef.current = merged
    setProgress(merged)
    setProfile(prof)
    setNeedsUsername(false)
    hydrated.current = true
  }, [])

  const hydrate = useCallback(
    async (u) => {
      if (hydrateKey.current === u.uid) return
      hydrateKey.current = u.uid
      hydrated.current = false
      setSyncing(true)
      setSyncError('')
      try {
        let prof = await svc.getProfile(u.uid)
        if (!prof?.username && signupName.current) {
          try {
            await svc.claimUsername(u.uid, signupName.current)
            prof = await svc.getProfile(u.uid)
          } catch (e) {
            setSyncError(cloudMessage(e))
          }
        }
        signupName.current = null
        if (!prof?.username) {
          setProfile(null)
          setNeedsUsername(true)
          hydrateKey.current = null
          return
        }
        await finishHydrate(u, prof)
      } catch (e) {
        hydrateKey.current = null
        setSyncError(cloudMessage(e))
      } finally {
        setSyncing(false)
      }
    },
    [finishHydrate],
  )

  useEffect(() => {
    if (!firebaseReady) return undefined
    return onAuthStateChanged(auth, (u) => {
      if (!u) {
        hydrateKey.current = null
        hydrated.current = false
        dirty.current = false
        const guest = loadGuest()
        progressRef.current = guest
        setProgress(guest)
        setUser(null)
        setProfile(null)
        setNeedsUsername(false)
        setSyncError('')
        setAuthReady(true)
        return
      }
      if (hydrateKey.current && hydrateKey.current !== u.uid) {
        const guest = loadGuest()
        progressRef.current = guest
        setProgress(guest)
      }
      setUser(u)
      setAuthReady(true)
      hydrate(u)
    })
  }, [hydrate])

  const retrySync = useCallback(() => {
    if (!hydrated.current && userRef.current) {
      hydrateKey.current = null
      hydrate(userRef.current)
    } else {
      dirty.current = true
      flush()
    }
  }, [hydrate, flush])

  /* ----- account actions (each throws an Error with a user-friendly message) ----- */

  // Username + password only. The username maps to a synthetic email, so there is no
  // email verification and no inbox involved. usernames/{lowercase} keeps names unique.
  const signUp = useCallback(async (username, password) => {
    const bad = validateUsername(username)
    if (bad) throw new Error(bad)
    try {
      if (!(await svc.isUsernameAvailable(username))) throw new Error('That username is taken.')
    } catch (e) {
      throw new Error(cloudMessage(e))
    }
    signupName.current = username
    try {
      const cred = await createUserWithEmailAndPassword(auth, usernameToEmail(username), password)
      updateProfile(cred.user, { displayName: username }).catch(() => {})
    } catch (e) {
      signupName.current = null
      throw new Error(authMessage(e))
    }
  }, [])

  const signIn = useCallback(async (username, password) => {
    if (validateUsername(username)) throw new Error('Username or password is incorrect.')
    try {
      await signInWithEmailAndPassword(auth, usernameToEmail(username), password)
    } catch (e) {
      throw new Error(authMessage(e))
    }
  }, [])

  const googleSignIn = useCallback(async (username) => {
    if (username && !validateUsername(username)) signupName.current = username
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (e) {
      signupName.current = null
      throw new Error(authMessage(e))
    }
  }, [])

  const signOut = useCallback(async () => {
    await flush()
    await fbSignOut(auth)
  }, [flush])

  const chooseUsername = useCallback(
    async (username) => {
      const bad = validateUsername(username)
      if (bad) throw new Error(bad)
      const u = userRef.current
      if (!u) throw new Error('Sign in first.')
      try {
        await svc.claimUsername(u.uid, username)
      } catch (e) {
        throw new Error(cloudMessage(e))
      }
      hydrateKey.current = null
      await hydrate(u)
    },
    [hydrate],
  )

  const setGuestName = useCallback((name) => {
    const clean = name.trim().slice(0, 16)
    setGuestNameState(clean)
    write('guestName', clean)
  }, [])

  const totals = useMemo(() => totalsOf(progress), [progress])

  const value = useMemo(
    () => ({
      user,
      authReady,
      profile,
      cloud: firebaseReady && !!user && !!profile,
      displayName: profile?.username || guestName || 'Guest',
      needsUsername,
      syncing,
      syncError,
      retrySync,
      progress,
      totalPlaytime: totals.totalPlaytime,
      totalScore: totals.totalScore,
      addPlaytime,
      saveGame,
      getSave,
      getBest,
      submitScore,
      authModal,
      openAuth: (mode = 'signup') => setAuthModal(mode),
      closeAuth: () => setAuthModal(null),
      signUp,
      signIn,
      googleSignIn,
      signOut,
      chooseUsername,
      guestName,
      setGuestName,
    }),
    [
      user, authReady, profile, guestName, needsUsername, syncing, syncError, retrySync, progress, totals,
      addPlaytime, saveGame, getSave, getBest, submitScore, authModal, signUp, signIn, googleSignIn,
      signOut, chooseUsername, setGuestName,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
