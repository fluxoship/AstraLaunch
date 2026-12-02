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

// Browsers disagree on which fullscreen property exists. Normalize once.
function getFullscreenElement() {
  if (typeof document === 'undefined') return null
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  )
}

function requestFullscreen(el) {
  const fn =
    el.requestFullscreen ||
    el.webkitRequestFullscreen ||
    el.webkitRequestFullScreen ||
    el.mozRequestFullScreen ||
    el.msRequestFullscreen
  if (!fn) return Promise.reject(new Error('Fullscreen API not supported'))
  return Promise.resolve(fn.call(el))
}

function exitFullscreen() {
  const fn =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.webkitCancelFullScreen ||
    document.mozCancelFullScreen ||
    document.msExitFullscreen
  if (!fn) return Promise.resolve()
  return Promise.resolve(fn.call(document))
}

// Tell canvas games to re-measure after a layout change. rAF + a microtask
// covers browsers that fire fullscreenchange before the element has resized.
function broadcastResize() {
  const fire = () => {
    try {
      window.dispatchEvent(new Event('resize'))
      window.dispatchEvent(new CustomEvent('astralaunch:resize'))
    } catch {
      /* no-op */
    }
  }
  requestAnimationFrame(() => {
    fire()
    // second pass: some engines only settle one frame later (Safari)
    requestAnimationFrame(fire)
  })
  // Fallback for engines that don't settle at all.
  setTimeout(fire, 60)
  setTimeout(fire, 220)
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

  // Keep local state in sync with the real fullscreen element, whether the
  // change came from our button, an Esc keypress, or an inner element (game
  // canvas) requesting fullscreen. Also re-broadcast resize so canvas games
  // re-measure their renderers after the box has actually resized.
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = getFullscreenElement()
      const stageEl = stage.current
      const ownedByStage = Boolean(
        fsEl && stageEl && (fsEl === stageEl || stageEl.contains(fsEl)),
      )
      setIsFullscreen(ownedByStage)
      // Always re-measure: entering, leaving, or even an inner element's
      // fullscreen changes the effective viewport of the game.
      broadcastResize()
    }

    document.addEventListener('fullscreenchange', onFsChange)
    document.addEventListener('webkitfullscreenchange', onFsChange)
    document.addEventListener('mozfullscreenchange', onFsChange)
    document.addEventListener('MSFullscreenChange', onFsChange)
    window.addEventListener('orientationchange', onFsChange)

    // Initial sync in case the page loaded while already fullscreen.
    onFsChange()

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange)
      document.removeEventListener('webkitfullscreenchange', onFsChange)
      document.removeEventListener('mozfullscreenchange', onFsChange)
      document.removeEventListener('MSFullscreenChange', onFsChange)
      window.removeEventListener('orientationchange', onFsChange)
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
      const currentFs = getFullscreenElement()
      if (currentFs) {
        // If something *inside* the stage is fullscreen, exit it. Otherwise
        // exit the stage. Either way we end up out of fullscreen.
        await exitFullscreen()
        return
      }
      // Optimistically mark the class so the CSS fallback applies immediately,
      // even on engines that don't support the :fullscreen pseudo-class.
      setIsFullscreen(true)
      await requestFullscreen(el)
    } catch (err) {
      setIsFullscreen(false)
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
          {game.scored && <span>Best <b>{(progress.best && progress.best[id]) || 0}</b></span>}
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
