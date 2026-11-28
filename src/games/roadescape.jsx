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
const LANES = [120, 200, 280, 360]

export default function RoadEscape({ api }) {
  const canvasRef = useRef(null)
  const totals = useRef(api.loadSave() || { runs: 0, maxDist: 0, carsAvoided: 0 })
  const [status, setStatus] = useState('ready') // ready | running | over
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)
  const [nitroActive, setNitroActive] = useState(false)

  const gameState = useRef({
    carX: 240,
    carY: 520,
    laneIdx: 1,
    targetX: 240,
    speed: 6,
    dist: 0,
    carsAvoided: 0,
    boost: 100,
    obstacles: [],
    particles: [],
    roadOffset: 0,
    keys: {},
  })

  const spawnObstacle = (dist) => {
    const lane = Math.floor(Math.random() * LANES.length)
    const types = ['traffic', 'traffic', 'police', 'barrier', 'nitro']
    const type = types[Math.floor(Math.random() * types.length)]
    return {
      x: LANES[lane],
      y: -100 - Math.random() * 200,
      lane,
      type,
      speed: type === 'police' ? 3.5 : type === 'nitro' ? 0 : 2 + Math.random() * 2,
    }
  }

  const freshGame = () => {
    const obs = []
    for (let i = 0; i < 4; i++) {
      obs.push({
        x: LANES[Math.floor(Math.random() * LANES.length)],
        y: -150 - i * 180,
        lane: Math.floor(Math.random() * LANES.length),
        type: Math.random() > 0.7 ? 'police' : 'traffic',
        speed: 2.5,
      })
    }
    return {
      carX: LANES[1],
      carY: 520,
      laneIdx: 1,
      targetX: LANES[1],
      speed: 6,
      dist: 0,
      carsAvoided: 0,
      boost: 100,
      obstacles: obs,
      particles: [],
      roadOffset: 0,
      keys: {},
    }
  }

  const start = useCallback(() => {
    gameState.current = freshGame()
    setScore(0)
    setNewBest(false)
    setStatus('running')
  }, [])

  const steerLeft = useCallback(() => {
    const g = gameState.current
    if (g.laneIdx > 0) {
      g.laneIdx--
      g.targetX = LANES[g.laneIdx]
    }
  }, [])

  const steerRight = useCallback(() => {
    const g = gameState.current
    if (g.laneIdx < LANES.length - 1) {
      g.laneIdx++
      g.targetX = LANES[g.laneIdx]
    }
  }, [])

  const setBoost = useCallback((active) => {
    setNitroActive(active)
    gameState.current.isBoosting = active
  }, [])

  useEffect(() => {
    if (status !== 'running') return undefined
    let reqId
    let alive = true

    const loop = () => {
      if (!alive) return
      const g = gameState.current
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        // Handle input steering inertia
        g.carX += (g.targetX - g.carX) * 0.25

        // Boost logic
        const boosting = g.isBoosting && g.boost > 0
        const currentSpeed = boosting ? g.speed * 1.8 : g.speed
        if (boosting) {
          g.boost = Math.max(0, g.boost - 0.8)
          if (Math.random() < 0.6) {
            g.particles.push({
              x: g.carX + (Math.random() - 0.5) * 20,
              y: g.carY + 30,
              vx: (Math.random() - 0.5) * 2,
              vy: 4 + Math.random() * 3,
              life: 15,
            })
          }
        } else {
          g.boost = Math.min(100, g.boost + 0.2)
        }

        g.dist += currentSpeed * 0.1
        g.roadOffset = (g.roadOffset + currentSpeed) % 40

        // Escalate speed
        g.speed = Math.min(14, 6 + Math.floor(g.dist / 300) * 0.8)

        // Spawn obstacles
        if (g.obstacles.length < 5 && Math.random() < 0.04 + g.dist / 10000) {
          g.obstacles.push(spawnObstacle(g.dist))
        }

        // Update obstacles
        for (let i = g.obstacles.length - 1; i >= 0; i--) {
          const o = g.obstacles[i]
          o.y += currentSpeed - o.speed

          // Check collision
          const dx = Math.abs(g.carX - o.x)
          const dy = Math.abs(g.carY - o.y)
          if (dx < 28 && dy < 45) {
            if (o.type === 'nitro') {
              g.boost = Math.min(100, g.boost + 40)
              g.obstacles.splice(i, 1)
              continue
            } else {
              // Crash!
              alive = false
              const finalScore = Math.floor(g.dist + g.carsAvoided * 25)
              setScore(finalScore)
              totals.current = {
                runs: totals.current.runs + 1,
                maxDist: Math.max(totals.current.maxDist, Math.floor(g.dist)),
                carsAvoided: totals.current.carsAvoided + g.carsAvoided,
              }
              api.saveGame(totals.current)
              const isBest = api.submitScore(finalScore)
              setNewBest(isBest)
              setBest(api.getBest())
              setStatus('over')
              return
            }
          }

          // Off screen bottom
          if (o.y > HEIGHT + 60) {
            g.obstacles.splice(i, 1)
            g.carsAvoided++
          }
        }

        // Update particles
        for (let i = g.particles.length - 1; i >= 0; i--) {
          const p = g.particles[i]
          p.x += p.vx
          p.y += p.vy
          p.life--
          if (p.life <= 0) g.particles.splice(i, 1)
        }

        // --- DRAWING ---
        // Road background
        ctx.fillStyle = '#0f131a'
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        // Grass shoulders
        ctx.fillStyle = '#161c24'
        ctx.fillRect(0, 0, 70, HEIGHT)
        ctx.fillRect(WIDTH - 70, 0, 70, HEIGHT)

        // Road surface
        ctx.fillStyle = '#1e2330'
        ctx.fillRect(70, 0, WIDTH - 140, HEIGHT)

        // Road side borders (red/white curbs)
        ctx.fillStyle = '#ef4444'
        ctx.fillRect(66, 0, 4, HEIGHT)
        ctx.fillRect(WIDTH - 70, 0, 4, HEIGHT)

        // Lane markings (dashed lines)
        ctx.strokeStyle = '#39ff14'
        ctx.lineWidth = 4
        ctx.setLineDash([20, 20])
        ctx.lineDashOffset = -g.roadOffset
        ;[180, 280].forEach((lx) => {
          ctx.beginPath()
          ctx.moveTo(lx, 0)
          ctx.lineTo(lx, HEIGHT)
          ctx.stroke()
        })
        ctx.setLineDash([])

        // Draw particles
        g.particles.forEach((p) => {
          ctx.fillStyle = boosting ? '#39ff14' : '#ffaa00'
          ctx.fillRect(p.x, p.y, 3, 3)
        })

        // Draw obstacles
        g.obstacles.forEach((o) => {
          ctx.save()
          ctx.translate(o.x, o.y)
          if (o.type === 'police') {
            // Police car with flashing lights
            ctx.fillStyle = '#222'
            ctx.fillRect(-18, -28, 36, 56)
            ctx.fillStyle = Math.floor(Date.now() / 150) % 2 === 0 ? '#3b82f6' : '#ef4444'
            ctx.fillRect(-6, -6, 12, 12)
          } else if (o.type === 'nitro') {
            ctx.fillStyle = '#39ff14'
            ctx.beginPath()
            ctx.arc(0, 0, 16, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#050a06'
            ctx.font = 'bold 12px sans-serif'
            ctx.textAlign = 'center'
            ctx.fillText('N', 0, 4)
          } else if (o.type === 'barrier') {
            ctx.fillStyle = '#fbbf24'
            ctx.fillRect(-22, -12, 44, 24)
            ctx.fillStyle = '#000'
            ctx.fillRect(-18, -8, 36, 16)
          } else {
            // Civilian car
            ctx.fillStyle = ['#3b82f6', '#ec4899', '#8b5cf6', '#10b981'][o.lane % 4]
            ctx.fillRect(-18, -28, 36, 56)
            ctx.fillStyle = '#111'
            ctx.fillRect(-14, -22, 28, 14) // windshield
            ctx.fillRect(-14, 10, 28, 12) // rear window
          }
          ctx.restore()
        })

        // Draw Player Car
        ctx.save()
        ctx.translate(g.carX, g.carY)
        // Headlights glow if boosting
        if (boosting) {
          ctx.shadowBlur = 20
          ctx.shadowColor = '#39ff14'
        }
        ctx.fillStyle = '#ef4444'
        ctx.fillRect(-18, -28, 36, 56)
        // Windshield
        ctx.fillStyle = '#111'
        ctx.fillRect(-14, -20, 28, 14)
        // Roof & stripes
        ctx.fillStyle = '#b91c1c'
        ctx.fillRect(-12, -6, 24, 22)
        ctx.fillStyle = '#39ff14'
        ctx.fillRect(-3, -24, 6, 48)
        ctx.restore()

        setScore(Math.floor(g.dist + g.carsAvoided * 25))
      }
      reqId = requestAnimationFrame(loop)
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
        steerLeft()
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        steerRight()
      } else if (['ArrowUp', 'KeyW', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault()
        setBoost(true)
      } else if ((e.code === 'Space' || e.code === 'Enter') && status !== 'running') {
        e.preventDefault()
        start()
      }
    }
    const onKeyUp = (e) => {
      if (['ArrowUp', 'KeyW', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        setBoost(false)
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [status, start, steerLeft, steerRight, setBoost])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Score <b>{score}</b></span>
        <span>Boost <b>{Math.floor(gameState.current.boost)}%</b></span>
        <span>Best <b>{best}</b></span>
      </div>
      <div className="canvas-wrap">
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} aria-label="Road Escape game board" style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }} />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Crash! Game Over' : 'Road Escape'}</h3>
            {status === 'over' && (
              <p>
                Score: {score}.{newBest ? ' New high score!' : ''}
              </p>
            )}
            <button className="btn primary" onClick={start}>
              {status === 'over' ? 'Play again' : 'Start Engine'}
            </button>
            <p className="hint">A/D or Arrow keys to steer. W / Up / Shift for Nitro Boost.</p>
          </div>
        )}
      </div>
      <div className="dpad" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: '0.75rem' }}>
        <button className="btn" onClick={steerLeft}><Chevron dir="left" /> Steer Left</button>
        <button className="btn primary" onTouchStart={() => setBoost(true)} onTouchEnd={() => setBoost(false)} onMouseDown={() => setBoost(true)} onMouseUp={() => setBoost(false)}>⚡ Nitro</button>
        <button className="btn" onClick={steerRight}>Steer Right <Chevron dir="right" /></button>
      </div>
    </div>
  )
}
