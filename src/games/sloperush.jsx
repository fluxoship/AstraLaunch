import { useCallback, useEffect, useRef, useState } from 'react'

function Chevron({ dir }) {
  const rot = { up: 0, right: 90, down: 180, left: 270 }[dir]
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style={{ transform: `rotate(${rot}deg)` }}>
      <path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  )
}

const WIDTH = 480
const HEIGHT = 640

export default function SlopeRush({ api }) {
  const canvasRef = useRef(null)
  const totals = useRef(api.loadSave() || { runs: 0, maxDist: 0 })
  const [status, setStatus] = useState('ready') // ready | running | paused | over
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)

  const gState = useRef({
    playerX: 0,
    targetX: 0,
    playerZHeight: 0,
    vz: 0,
    speed: 22, // depth units/sec
    dist: 0,
    obstacles: [],
    trail: [],
    sparks: [],
    spawnTimer: 0.45,
    hudTimer: 0,
    shiftDir: 0,
  })

  const freshGame = () => ({
    playerX: 0,
    targetX: 0,
    playerZHeight: 0,
    vz: 0,
    speed: 22,
    dist: 0,
    obstacles: [],
    trail: [],
    sparks: [],
    spawnTimer: 0.45,
    hudTimer: 0,
    shiftDir: 0,
  })

  const start = useCallback(() => {
    gState.current = freshGame()
    setScore(0)
    setNewBest(false)
    setStatus('running')
  }, [])

  const togglePause = useCallback(() => {
    setStatus((s) => {
      if (s === 'running') {
        gState.current.shiftDir = 0
        return 'paused'
      }
      if (s === 'paused') return 'running'
      return s
    })
  }, [])

  const moveLeft = useCallback(() => {
    const g = gState.current
    g.targetX = Math.max(-0.82, g.targetX - 0.42)
  }, [])

  const moveRight = useCallback(() => {
    const g = gState.current
    g.targetX = Math.min(0.82, g.targetX + 0.42)
  }, [])

  const jump = useCallback(() => {
    const g = gState.current
    if (g.playerZHeight <= 0.01) {
      g.vz = 9.5
    }
  }, [])

  const setShift = useCallback((dir) => {
    gState.current.shiftDir = dir
  }, [])

  useEffect(() => {
    if (status !== 'running') return undefined
    let reqId = 0
    let last = performance.now()
    let alive = true

    const finishGame = (g) => {
      alive = false
      const finalScore = Math.floor(g.dist)
      setScore(finalScore)
      totals.current = {
        runs: totals.current.runs + 1,
        maxDist: Math.max(totals.current.maxDist, finalScore),
      }
      api.saveGame(totals.current)
      const isBest = api.submitScore(finalScore)
      setNewBest(isBest)
      setBest(api.getBest())
      setStatus('over')
    }

    const spawnObstacle = () => {
      const lanes = [-0.58, 0, 0.58]
      const laneX = lanes[Math.floor(Math.random() * lanes.length)] + (Math.random() - 0.5) * 0.16
      const isLow = Math.random() > 0.68
      return {
        x: Math.max(-0.75, Math.min(0.75, laneX)),
        z: 42,
        width: 0.34 + Math.random() * 0.14,
        height: isLow ? 0.55 : 1.35,
        kind: isLow ? 'low' : 'wall',
      }
    }

    const loop = (now) => {
      if (!alive) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      const g = gState.current
      const ctx = canvasRef.current?.getContext('2d')

      if (g.shiftDir !== 0) {
        g.targetX = Math.max(-0.82, Math.min(0.82, g.targetX + g.shiftDir * 1.45 * dt))
      }

      g.playerX += (g.targetX - g.playerX) * Math.min(1, dt * 14)

      if (g.playerZHeight > 0 || g.vz > 0) {
        g.vz -= 25 * dt
        g.playerZHeight = Math.max(0, g.playerZHeight + g.vz * dt)
        if (g.playerZHeight === 0) g.vz = 0
      }

      g.speed = Math.min(44, 22 + Math.floor(g.dist / 220) * 2.2)
      g.dist += g.speed * 0.55 * dt

      g.spawnTimer -= dt
      if (g.spawnTimer <= 0 && g.obstacles.length < 10) {
        g.obstacles.push(spawnObstacle())
        g.spawnTimer = Math.max(0.28, 0.65 - Math.min(0.32, g.dist / 3000))
      }

      for (let i = g.obstacles.length - 1; i >= 0; i--) {
        const o = g.obstacles[i]
        o.z -= g.speed * dt

        // Collision window near player plane (z around 1.2)
        if (o.z > 0.4 && o.z < 2.1) {
          const closeX = Math.abs(g.playerX - o.x) < o.width * 0.58
          const clearsHeight = o.kind === 'low' && g.playerZHeight > 0.72
          if (closeX && !clearsHeight) {
            for (let s = 0; s < 18; s++) {
              const ang = (Math.PI * 2 * s) / 18
              g.sparks.push({
                x: WIDTH / 2 + g.playerX * 150,
                y: HEIGHT * 0.72 - g.playerZHeight * 24,
                vx: Math.cos(ang) * 140,
                vy: Math.sin(ang) * 140,
                life: 0.4,
              })
            }
            finishGame(g)
            return
          }
        }

        if (o.z < -2.5) {
          g.obstacles.splice(i, 1)
        }
      }

      for (let i = g.sparks.length - 1; i >= 0; i--) {
        const sp = g.sparks[i]
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
        sp.life -= dt
        if (sp.life <= 0) g.sparks.splice(i, 1)
      }

      if (ctx) {
        const cx = WIDTH / 2
        const horizonY = HEIGHT * 0.34
        const deckBottomY = HEIGHT * 0.86
        const halfBottomW = 190
        const halfTopW = 54

        // Deep space background + horizon glow
        const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT)
        bg.addColorStop(0, '#04070e')
        bg.addColorStop(0.45, '#091326')
        bg.addColorStop(1, '#060911')
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        const glow = ctx.createRadialGradient(cx, horizonY, 8, cx, horizonY, 170)
        glow.addColorStop(0, 'rgba(0, 212, 255, 0.35)')
        glow.addColorStop(1, 'rgba(0, 212, 255, 0)')
        ctx.fillStyle = glow
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        // Track deck
        ctx.fillStyle = 'rgba(13, 24, 44, 0.88)'
        ctx.beginPath()
        ctx.moveTo(cx - halfTopW, horizonY)
        ctx.lineTo(cx + halfTopW, horizonY)
        ctx.lineTo(cx + halfBottomW, deckBottomY)
        ctx.lineTo(cx - halfBottomW, deckBottomY)
        ctx.closePath()
        ctx.fill()

        // Longitudinal track rails
        const laneFracs = [-1, -0.5, 0, 0.5, 1]
        laneFracs.forEach((lf, idx) => {
          const isEdge = idx === 0 || idx === laneFracs.length - 1
          ctx.strokeStyle = isEdge ? '#00d4ff' : 'rgba(56, 189, 248, 0.25)'
          ctx.lineWidth = isEdge ? 2.5 : 1.2
          ctx.beginPath()
          ctx.moveTo(cx + lf * halfTopW, horizonY)
          ctx.lineTo(cx + lf * halfBottomW, deckBottomY)
          ctx.stroke()
        })

        // Transverse scrolling bars
        const scrollFrac = (g.dist * 0.12) % 1
        for (let i = 0; i < 12; i++) {
          const t = Math.min(1, Math.max(0, (i + scrollFrac) / 12))
          const p = t * t
          const y = horizonY + (deckBottomY - horizonY) * p
          const hw = halfTopW + (halfBottomW - halfTopW) * p
          ctx.strokeStyle = `rgba(0, 212, 255, ${0.08 + p * 0.26})`
          ctx.lineWidth = 1 + p * 1.4
          ctx.beginPath()
          ctx.moveTo(cx - hw, y)
          ctx.lineTo(cx + hw, y)
          ctx.stroke()
        }

        // Obstacles sorted far-to-near
        const sorted = [...g.obstacles].sort((a, b) => b.z - a.z)
        sorted.forEach((o) => {
          const t = Math.max(0, Math.min(1, 1 - o.z / 42))
          const p = t * t
          const yBase = horizonY + (deckBottomY - horizonY) * p
          const hw = halfTopW + (halfBottomW - halfTopW) * p
          const ox = cx + o.x * hw
          const w = o.width * hw * 1.35
          const h = (o.kind === 'low' ? 14 : 30) * (0.2 + p * 1.1)

          ctx.save()
          ctx.fillStyle = o.kind === 'low' ? '#f59e0b' : '#ef4444'
          ctx.strokeStyle = o.kind === 'low' ? '#fde68a' : '#fca5a5'
          ctx.lineWidth = 1.5
          ctx.fillRect(ox - w / 2, yBase - h, w, h)
          ctx.strokeRect(ox - w / 2, yBase - h, w, h)
          ctx.restore()
        })

        // Player position & shadow
        const playerT = 1 - 1.25 / 42
        const playerP = playerT * playerT
        const groundY = horizonY + (deckBottomY - horizonY) * playerP
        const playerHw = halfTopW + (halfBottomW - halfTopW) * playerP
        const px = cx + g.playerX * playerHw
        const py = groundY - g.playerZHeight * 24

        g.trail.push({ x: px, y: py, life: 0.22 })
        for (let i = g.trail.length - 1; i >= 0; i--) {
          const tr = g.trail[i]
          tr.y += g.speed * 2.2 * dt
          tr.life -= dt
          if (tr.life <= 0) {
            g.trail.splice(i, 1)
            continue
          }
          ctx.globalAlpha = (tr.life / 0.22) * 0.45
          ctx.fillStyle = '#00d4ff'
          ctx.beginPath()
          ctx.arc(tr.x, tr.y, 10 * (tr.life / 0.22), 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1

        // Ground shadow
        const shadowScale = Math.max(0.45, 1 - g.playerZHeight * 0.2)
        ctx.fillStyle = 'rgba(2, 6, 23, 0.65)'
        ctx.beginPath()
        ctx.ellipse(px, groundY + 2, 16 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2)
        ctx.fill()

        // Player sphere
        ctx.save()
        ctx.shadowBlur = 18
        ctx.shadowColor = '#00d4ff'
        ctx.fillStyle = '#00d4ff'
        ctx.beginPath()
        ctx.arc(px, py, 14, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.fillStyle = '#07090d'
        ctx.beginPath()
        ctx.arc(px, py, 5.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        g.sparks.forEach((sp) => {
          ctx.globalAlpha = Math.max(0, sp.life / 0.4)
          ctx.fillStyle = '#38bdf8'
          ctx.fillRect(sp.x - 2.5, sp.y - 2.5, 5, 5)
        })
        ctx.globalAlpha = 1
      }

      g.hudTimer += dt
      if (g.hudTimer >= 0.08) {
        g.hudTimer = 0
        setScore(Math.floor(g.dist))
      }

      reqId = requestAnimationFrame(loop)
    }

    reqId = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(reqId)
    }
  }, [status, api])

  useEffect(() => {
    const onKey = (e) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') moveLeft()
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') moveRight()
      } else if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') jump()
        else if (status === 'ready' || status === 'over') start()
      } else if (e.code === 'Enter' && (status === 'ready' || status === 'over')) {
        e.preventDefault()
        start()
      } else if (e.code === 'KeyP' && (status === 'running' || status === 'paused')) {
        e.preventDefault()
        togglePause()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, start, togglePause, moveLeft, moveRight, jump])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Distance <b>{score}m</b></span>
        <span>Best <b>{best}m</b></span>
        {status === 'running' && (
          <button className="btn ghost small" type="button" onClick={togglePause}>Pause</button>
        )}
      </div>
      <div className="canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Slope Rush game board"
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }}
        />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Crash! Game Over' : status === 'paused' ? 'Paused' : 'Slope Rush'}</h3>
            {status === 'over' && (
              <p>
                Distance: {score}m.{newBest ? ' New distance record!' : ''}
              </p>
            )}
            <button
              className="btn primary"
              type="button"
              onClick={() => (status === 'paused' ? togglePause() : start())}
            >
              {status === 'paused' ? 'Resume' : status === 'over' ? 'Play Again' : 'Start Run'}
            </button>
            <p className="hint">A/D or Left/Right to steer. Space / Up / W to jump low barriers.</p>
          </div>
        )}
      </div>
      <div className="dpad" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: '0.75rem' }}>
        <button
          className="btn"
          type="button"
          onTouchStart={() => setShift(-1)}
          onTouchEnd={() => setShift(0)}
          onMouseDown={() => setShift(-1)}
          onMouseUp={() => setShift(0)}
          onClick={moveLeft}
        >
          <Chevron dir="left" /> Left
        </button>
        <button className="btn primary" type="button" onClick={jump}>
          Jump
        </button>
        <button
          className="btn"
          type="button"
          onTouchStart={() => setShift(1)}
          onTouchEnd={() => setShift(0)}
          onMouseDown={() => setShift(1)}
          onMouseUp={() => setShift(0)}
          onClick={moveRight}
        >
          Right <Chevron dir="right" />
        </button>
      </div>
    </div>
  )
}
