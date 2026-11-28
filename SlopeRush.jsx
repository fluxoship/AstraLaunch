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
  const [status, setStatus] = useState('ready') // ready | running | over
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)

  const gState = useRef({
    playerX: 0, // -1 to 1 across track
    targetX: 0,
    speed: 8,
    dist: 0,
    obstacles: [],
    trackAngle: 0,
    shiftDir: 0,
  })

  const freshGame = () => ({
    playerX: 0,
    targetX: 0,
    speed: 8,
    dist: 0,
    obstacles: [],
    trackAngle: 0,
    shiftDir: 0,
  })

  const start = useCallback(() => {
    gState.current = freshGame()
    setScore(0)
    setNewBest(false)
    setStatus('running')
  }, [])

  const moveLeft = useCallback(() => {
    const g = gState.current
    g.targetX = Math.max(-1, g.targetX - 0.45)
  }, [])

  const moveRight = useCallback(() => {
    const g = gState.current
    g.targetX = Math.min(1, g.targetX + 0.45)
  }, [])

  const setShift = useCallback((dir) => {
    gState.current.shiftDir = dir
  }, [])

  useEffect(() => {
    if (status !== 'running') return undefined
    let reqId
    let alive = true

    const loop = () => {
      if (!alive) return
      const g = gState.current
      const ctx = canvasRef.current?.getContext('2d')

      if (g.shiftDir !== 0) {
        g.targetX = Math.max(-1, Math.min(1, g.targetX + g.shiftDir * 0.08))
      }

      g.playerX += (g.targetX - g.playerX) * 0.2
      g.dist += g.speed * 0.2
      g.speed = Math.min(16, 8 + Math.floor(g.dist / 250) * 0.6)
      g.trackAngle = Math.sin(g.dist / 120) * 0.4

      // Spawn obstacles (depth 0 to 1)
      if (g.obstacles.length < 12 && Math.random() < 0.08 + g.dist / 8000) {
        const laneX = (Math.random() - 0.5) * 1.6
        g.obstacles.push({
          x: laneX,
          z: 40, // depth from 40 down to 0
          width: 0.35 + Math.random() * 0.2,
          type: Math.random() > 0.8 ? 'gap' : 'block',
        })
      }

      // Update obstacles depth
      for (let i = g.obstacles.length - 1; i >= 0; i--) {
        const o = g.obstacles[i]
        o.z -= g.speed * 0.08

        // Check collision when close to player (z around 1 to 3)
        if (o.z > 0.5 && o.z < 2.2) {
          const dx = Math.abs(g.playerX - o.x)
          if (o.type === 'gap') {
            if (dx < 0.5 && o.z > 1.0 && o.z < 1.6) {
              // Fell into gap!
              alive = false
              finishGame(g)
              return
            }
          } else {
            if (dx < o.width * 0.75 && o.z > 1.0 && o.z < 1.8) {
              // Hit obstacle!
              alive = false
              finishGame(g)
              return
            }
          }
        }

        if (o.z < -2) {
          g.obstacles.splice(i, 1)
        }
      }

      if (ctx) {
        // Render 3D Perspective Tunnel / Slope
        ctx.fillStyle = '#0a0c0f'
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        const cx = WIDTH / 2
        const cy = HEIGHT / 2

        // Draw perspective grid / walls
        ctx.strokeStyle = '#1f242e'
        ctx.lineWidth = 1.5

        for (let i = 0; i < 15; i++) {
          const depth = ((i - (g.dist % 10) / 10) + 1) * 3
          const scale = 220 / depth
          const w = 180 * scale
          const h = 100 * scale

          ctx.beginPath()
          ctx.strokeRect(cx - w / 2 + g.trackAngle * scale * 20, cy - h / 2 + depth * 8, w, h)
        }

        // Draw Slope Track Floor / Walls
        ctx.fillStyle = '#121620'
        ctx.beginPath()
        ctx.moveTo(0, HEIGHT)
        ctx.lineTo(cx - 220 + g.trackAngle * 40, cy + 80)
        ctx.lineTo(cx + 220 + g.trackAngle * 40, cy + 80)
        ctx.lineTo(WIDTH, HEIGHT)
        ctx.closePath()
        ctx.fill()

        // Track side rails (glowing neon)
        ctx.strokeStyle = '#39ff14'
        ctx.lineWidth = 3
        ctx.shadowBlur = 12
        ctx.shadowColor = '#39ff14'

        ctx.beginPath()
        ctx.moveTo(cx - 220, cy + 80)
        ctx.lineTo(cx, cy - 40)
        ctx.lineTo(cx + 220, cy + 80)
        ctx.stroke()
        ctx.shadowBlur = 0

        // Draw Obstacles in 3D perspective
        // Sort by depth descending so further drawn first
        const sortedObs = [...g.obstacles].sort((a, b) => b.z - a.z)
        sortedObs.forEach((o) => {
          const scale = 220 / (o.z * 12 + 2)
          const ox = cx + o.x * 200 * scale + g.trackAngle * 30
          const oy = cy + (o.z * 18)

          if (scale > 0 && scale < 20) {
            ctx.save()
            if (o.type === 'gap') {
              ctx.fillStyle = '#ef4444'
              ctx.shadowBlur = 15
              ctx.shadowColor = '#ef4444'
              ctx.fillRect(ox - 60 * scale, oy, 120 * scale, 12 * scale)
            } else {
              ctx.fillStyle = '#ef4444'
              ctx.shadowBlur = 12
              ctx.shadowColor = '#ef4444'
              ctx.fillRect(ox - 35 * scale, oy - 25 * scale, 70 * scale, 35 * scale)
            }
            ctx.restore()
          }
        })

        // Draw Player Ball / Ship
        const playerScreenX = cx + g.playerX * 160 + g.trackAngle * 25
        const playerScreenY = cy + 110

        ctx.save()
        ctx.shadowBlur = 20
        ctx.shadowColor = '#39ff14'
        ctx.fillStyle = '#39ff14'
        ctx.beginPath()
        ctx.arc(playerScreenX, playerScreenY, 14, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#050a06'
        ctx.beginPath()
        ctx.arc(playerScreenX, playerScreenY, 6, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        setScore(Math.floor(g.dist))
      }

      reqId = requestAnimationFrame(loop)
    }

    const finishGame = (g) => {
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

    reqId = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(reqId)
    }
  }, [status, api])

  // Keyboard handlers
  useEffect(() => {
    const onKey = (e) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) {
        e.preventDefault()
        moveLeft()
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        moveRight()
      } else if ((e.code === 'Space' || e.code === 'Enter') && status !== 'running') {
        e.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, start, moveLeft, moveRight])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Distance <b>{score}m</b></span>
        <span>Best <b>{best}m</b></span>
      </div>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} aria-label="Slope Rush game board" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }} />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Crash! Game Over' : 'Slope / Tunnel Rush'}</h3>
            {status === 'over' && (
              <p>
                Distance: {score}m.{newBest ? ' New distance record!' : ''}
              </p>
            )}
            <button className="btn primary" onClick={start}>
              {status === 'over' ? 'Play Again' : 'Start Run'}
            </button>
            <p className="hint">A/D or Arrow keys to steer left/right down the tunnel.</p>
          </div>
        )}
      </div>
      <div className="dpad" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '0.75rem' }}>
        <button className="btn" onTouchStart={() => setShift(-1)} onTouchEnd={() => setShift(0)} onMouseDown={() => setShift(-1)} onMouseUp={() => setShift(0)} onClick={moveLeft}>
          <Chevron dir="left" /> Left
        </button>
        <button className="btn" onTouchStart={() => setShift(1)} onTouchEnd={() => setShift(0)} onMouseDown={() => setShift(1)} onMouseUp={() => setShift(0)} onClick={moveRight}>
          Right <Chevron dir="right" />
        </button>
      </div>
    </div>
  )
}
