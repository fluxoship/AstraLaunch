import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getGame } from '../games'
import { useApp } from '../context/AppContext'
import { usePlaytime } from '../hooks/usePlaytime'
import { fmtDuration } from '../lib/format'
import { navigate } from '../lib/router'
import ErrorBoundary from './ErrorBoundary'
import Loader from './Loader'
import { useAchievements } from '../context/AchievementsContext'

function go(e, to) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
  e.preventDefault()
  navigate(to)
}

export default function GameShell({ id, room = null }) {
  const game = getGame(id)
  const { progress, addPlaytime, saveGame, getSave, getBest, submitScore, cloud, openAuth } = useApp()
  const [session, setSession] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const stage = useRef(null)
  const { markPlayed } = useAchievements()

  useEffect(() => {
    if (game) markPlayed(game.id)
  }, [game, markPlayed])

  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement || null
      setIsFullscreen(Boolean(fsEl && stage.current && (fsEl === stage.current || stage.current.contains(fsEl))))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('webkitfullscreenchange', onFsChange)
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('webkitfullscreenchange', onFsChange)
    }
  }, [])

  const onTick = useCallback((dt) => setSession((s) => s + dt), [])
  usePlaytime(game?.id, addPlaytime, onTick)

  // Must stay referentially stable: games build engines/effects from it.
  const api = useMemo(
    () => ({
      loadSave: () => getSave(id),
      saveGame: (data) => saveGame(id, data),
      submitScore: (score) => submitScore(id, score),
      getBest: () => getBest(id),
      // Set when opened from a Friends & Chat invite: { code, mode: 'duel' | 'coop', role: 'host' | 'guest' }
      room,
    }),
    [id, getSave, saveGame, submitScore, getBest, room],
  )

  if (!game) {
    return (
      <div className="panel empty">
        <h2>That game does not exist</h2>
        <p>The link may be old. Pick something from the hub.</p>
        <a className="btn primary" href="/hub" onClick={(e) => go(e, '/hub')}>Back to the hub</a>
      </div>
    )
  }

  const Game = game.Component

  const toggleFullscreen = async () => {
    const el = stage.current
    if (!el) return

    try {
      const currentFs = document.fullscreenElement || document.webkitFullscreenElement
      if (currentFs) {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen()
        }
        return
      }

      if (el.requestFullscreen) {
        await el.requestFullscreen()
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen()
      } else {
        console.warn('Fullscreen API is not supported on this element/browser.')
      }
    } catch (err) {
      console.warn('Fullscreen request failed:', err)
    }
  }

  return (
    <section className="shell">
      <div className="shell-bar">
        <a className="btn ghost small" href="/hub" onClick={(e) => go(e, '/hub')}>Hub</a>
        <a className="btn ghost small" href={`/game/${id}`} onClick={(e) => go(e, `/game/${id}`)}>Details</a>
        <h1>{game.title}</h1>
        {room && <span className="badge pvp">Room {room.code} ({room.mode === 'coop' ? 'Co-op' : 'Duel'})</span>}
        <div className="shell-stats">
          <span>This session <b>{fmtDuration(session)}</b></span>
          <span>All time <b>{fmtDuration(progress.playtime[id] || 0)}</b></span>
          {game.scored && <span>Best <b>{progress.best[id] || 0}</b></span>}
        </div>
        <button type="button" className="btn small" onClick={toggleFullscreen}>
          {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
        </button>
      </div>

      <div className={`stage ${isFullscreen ? 'is-fullscreen' : ''}`} ref={stage}>
        <ErrorBoundary>
          <Suspense fallback={<Loader block label={`Loading ${game.title}`} />}>
            <Game api={api} />
          </Suspense>
        </ErrorBoundary>
      </div>

      <p className="hint">
        {cloud
          ? 'Progress syncs to your account automatically.'
          : (
            <>
              Progress is saved on this device.{' '}
              <button type="button" className="link" onClick={() => openAuth('signup')}>Create an account</button> to keep it everywhere and join the leaderboards.
            </>
          )}
      </p>
    </section>
  )
}
