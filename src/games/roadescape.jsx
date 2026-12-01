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
const ROAD_LEFT = 76
const ROAD_RIGHT = WIDTH - 76
const ROAD_W = ROAD_RIGHT - ROAD_LEFT
const LANES = [
  ROAD_LEFT + ROAD_W * 0.125,
  ROAD_LEFT + ROAD_W * 0.375,
  ROAD_LEFT + ROAD_W * 0.625,
  ROAD_LEFT + ROAD_W * 0.875,
]

const CAR_PALETTES = [
  { body: '#2563eb', trim: '#93c5fd', roof: '#1d4ed8' },
  { body: '#0891b2', trim: '#67e8f9', roof: '#0e7490' },
  { body: '#7c3aed', trim: '#c4b5fd', roof: '#6d28d9' },
  { body: '#059669', trim: '#6ee7b7', roof: '#047857' },
]

export default function RoadEscape({ api }) {
  const canvasRef = useRef(null)
  const totals = useRef(api.loadSave() || { runs: 0, maxDist: 0, carsAvoided: 0 })
  const [status, setStatus] = useState('ready') // ready | running | paused | over
  const [score, setScore] = useState(0)
  const [boostPct, setBoostPct] = useState(100)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)
  const [callouts, setCallouts] = useState([])

  const gameState = useRef({
    carX: LANES[1],
    carY: 525,
    tilt: 0,
    laneIdx: 1,
    targetX: LANES[1],
    speed: 260, // px/sec
    dist: 0,
    bonusScore: 0,
    carsAvoided: 0,
    nearMisses: 0,
    boost: 100,
    isBoosting: false,
    obstacles: [],
    particles: [],
    popups: [],
    roadOffset: 0,
    spawnTimer: 0.45,
    hudTimer: 0,
    nearCooldown: 0,
  })

  const pushPopup = (text, x, y, color = '#00d4ff') => {
    const g = gameState.current
    g.popups.push({ text, x, y, color, life: 0.85, maxLife: 0.85 })
    setCallouts((prev) => [...prev.slice(-3), { id: `${Date.now()}-${Math.random()}`, text }])
  }

  const spawnObstacle = () => {
    const g = gameState.current
    const lane = Math.floor(Math.random() * LANES.length)
    const roll = Math.random()
    let type = 'traffic'
    if (roll > 0.86) type = 'nitro'
    else if (roll > 0.72) type = 'barrier'
    else if (roll > 0.52) type = 'police'

    const baseRel = type === 'police' ? 95 : type === 'nitro' ? 0 : 55 + Math.random() * 65
    return {
      x: LANES[lane],
      y: -85,
      lane,
      type,
      relSpeed: baseRel,
      palette: CAR_PALETTES[lane % CAR_PALETTES.length],
      nearChecked: false,
    }
  }

  const freshGame = () => {
    const obs = []
    for (let i = 0; i < 3; i++) {
      const lane = (i + 1) % LANES.length
      obs.push({
        x: LANES[lane],
        y: -140 - i * 195,
        lane,
        type: i === 1 ? 'police' : 'traffic',
        relSpeed: 75,
        palette: CAR_PALETTES[lane % CAR_PALETTES.length],
        nearChecked: false,
      })
    }
    return {
      carX: LANES[1],
      carY: 525,
      tilt: 0,
      laneIdx: 1,
      targetX: LANES[1],
      speed: 260,
      dist: 0,
      bonusScore: 0,
      carsAvoided: 0,
      nearMisses: 0,
      boost: 100,
      isBoosting: false,
      obstacles: obs,
      particles: [],
      popups: [],
      roadOffset: 0,
      spawnTimer: 0.5,
      hudTimer: 0,
      nearCooldown: 0,
    }
  }

  const start = useCallback(() => {
    gameState.current = freshGame()
    setScore(0)
    setBoostPct(100)
    setNewBest(false)
    setCallouts([])
    setStatus('running')
  }, [])

  const togglePause = useCallback(() => {
    setStatus((s) => {
      if (s === 'running') {
        gameState.current.isBoosting = false
        return 'paused'
      }
      if (s === 'paused') return 'running'
      return s
    })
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
    gameState.current.isBoosting = active
  }, [])

  useEffect(() => {
    if (status !== 'running') return undefined
    let reqId = 0
    let last = performance.now()
    let alive = true

    const finishCrash = (g) => {
      alive = false
      const finalScore = Math.floor(g.dist + g.carsAvoided * 25 + g.bonusScore)
      setScore(finalScore)
      setBoostPct(Math.floor(g.boost))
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
    }

    const loop = (now) => {
      if (!alive) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      const g = gameState.current
      const ctx = canvasRef.current?.getContext('2d')

      const prevX = g.carX
      g.carX += (g.targetX - g.carX) * Math.min(1, dt * 16)
      const vx = (g.carX - prevX) / Math.max(dt, 0.001)
      g.tilt += (Math.max(-0.22, Math.min(0.22, vx * 0.00035)) - g.tilt) * Math.min(1, dt * 14)

      const boosting = !!(g.isBoosting && g.boost > 1)
      const baseSpeed = Math.min(540, 260 + Math.floor(g.dist / 220) * 28)
      g.speed = baseSpeed
      const currentSpeed = boosting ? g.speed * 1.62 : g.speed

      if (boosting) {
        g.boost = Math.max(0, g.boost - 34 * dt)
        if (Math.random() < dt * 45) {
          g.particles.push({
            x: g.carX + (Math.random() - 0.5) * 18,
            y: g.carY + 32,
            vx: (Math.random() - 0.5) * 55,
            vy: 140 + Math.random() * 110,
            life: 0.28,
            maxLife: 0.28,
            color: '#00d4ff',
            size: 3.5,
          })
        }
      } else {
        g.boost = Math.min(100, g.boost + 11 * dt)
      }

      const mult = boosting ? 1.5 : 1
      g.dist += currentSpeed * 0.14 * mult * dt
      g.roadOffset = (g.roadOffset + currentSpeed * dt) % 64
      g.nearCooldown = Math.max(0, g.nearCooldown - dt)

      g.spawnTimer -= dt
      const sameLaneCount = g.obstacles.filter((o) => o.y < 140).length
      if (g.spawnTimer <= 0 && g.obstacles.length < 6 && sameLaneCount < 2) {
        g.obstacles.push(spawnObstacle())
        g.spawnTimer = Math.max(0.36, 0.88 - Math.min(0.42, g.dist / 3500))
      }

      for (let i = g.obstacles.length - 1; i >= 0; i--) {
        const o = g.obstacles[i]
        o.y += (currentSpeed - o.relSpeed) * dt

        const dx = Math.abs(g.carX - o.x)
        const dy = Math.abs(g.carY - o.y)

        if (o.type === 'nitro') {
          if (dx < 32 && dy < 42) {
            g.boost = Math.min(100, g.boost + 42)
            g.bonusScore += 50
            pushPopup('+NITRO & 50', o.x, o.y - 16, '#00d4ff')
            for (let p = 0; p < 12; p++) {
              const ang = (Math.PI * 2 * p) / 12
              g.particles.push({
                x: o.x,
                y: o.y,
                vx: Math.cos(ang) * 95,
                vy: Math.sin(ang) * 95,
                life: 0.35,
                maxLife: 0.35,
                color: '#38bdf8',
                size: 3,
              })
            }
            g.obstacles.splice(i, 1)
            continue
          }
        } else {
          // Forgiving inner hitbox
          const hitW = o.type === 'barrier' ? 28 : 25
          const hitH = o.type === 'barrier' ? 20 : 42
          if (dx < hitW && dy < hitH) {
            for (let p = 0; p < 22; p++) {
              const ang = Math.random() * Math.PI * 2
              const spd = 60 + Math.random() * 190
              g.particles.push({
                x: g.carX,
                y: g.carY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0.5,
                maxLife: 0.5,
                color: p % 2 === 0 ? '#38bdf8' : '#f97316',
                size: 4,
              })
            }
            finishCrash(g)
            return
          }

          // Near-miss detection when passing close beside an obstacle
          if (!o.nearChecked && o.y > g.carY + 12 && dx < 58 && dy < 68 && g.nearCooldown <= 0) {
            o.nearChecked = true
            g.nearCooldown = 0.45
            g.nearMisses += 1
            g.bonusScore += 75
            g.boost = Math.min(100, g.boost + 10)
            pushPopup('NEAR MISS +75', g.carX, g.carY - 38, '#7dd3fc')
          }
        }

        if (o.y > HEIGHT + 85) {
          g.obstacles.splice(i, 1)
          if (o.type !== 'nitro') g.carsAvoided += 1
        }
      }

      for (let i = g.particles.length - 1; i >= 0; i--) {
        const p = g.particles[i]
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.life -= dt
        if (p.life <= 0) g.particles.splice(i, 1)
      }

      for (let i = g.popups.length - 1; i >= 0; i--) {
        const pop = g.popups[i]
        pop.y -= 36 * dt
        pop.life -= dt
        if (pop.life <= 0) g.popups.splice(i, 1)
      }

      if (ctx) {
        // Obsidian space-highway backdrop
        ctx.fillStyle = '#060911'
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        // Side shoulders
        ctx.fillStyle = '#0b111e'
        ctx.fillRect(0, 0, ROAD_LEFT, HEIGHT)
        ctx.fillRect(ROAD_RIGHT, 0, WIDTH - ROAD_RIGHT, HEIGHT)

        // Asphalt surface with subtle gradient
        const roadGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT)
        roadGrad.addColorStop(0, '#0d1424')
        roadGrad.addColorStop(1, '#141e33')
        ctx.fillStyle = roadGrad
        ctx.fillRect(ROAD_LEFT, 0, ROAD_W, HEIGHT)

        // Cyan speed streaks along edges when boosting
        if (boosting) {
          ctx.strokeStyle = 'rgba(0, 212, 255, 0.25)'
          ctx.lineWidth = 2
          for (let s = 0; s < 8; s++) {
            const sx = s < 4 ? 18 + s * 14 : WIDTH - 18 - (s - 4) * 14
            const sy = ((g.roadOffset * 2.2 + s * 95) % (HEIGHT + 80)) - 40
            ctx.beginPath()
            ctx.moveTo(sx, sy)
            ctx.lineTo(sx, sy + 44)
            ctx.stroke()
          }
        }

        // Roadside light pylons
        for (let py = -64 + g.roadOffset; py < HEIGHT + 64; py += 64) {
          ctx.fillStyle = '#00d4ff'
          ctx.fillRect(ROAD_LEFT - 10, py, 4, 14)
          ctx.fillRect(ROAD_RIGHT + 6, py, 4, 14)
        }

        // Road boundaries
        ctx.fillStyle = '#00d4ff'
        ctx.fillRect(ROAD_LEFT - 3, 0, 3, HEIGHT)
        ctx.fillRect(ROAD_RIGHT, 0, 3, HEIGHT)

        // Dashed lane dividers
        ctx.save()
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)'
        ctx.lineWidth = 3
        ctx.setLineDash([26, 38])
        ctx.lineDashOffset = -g.roadOffset
        ;[
          ROAD_LEFT + ROAD_W * 0.25,
          ROAD_LEFT + ROAD_W * 0.5,
          ROAD_LEFT + ROAD_W * 0.75,
        ].forEach((lx) => {
          ctx.beginPath()
          ctx.moveTo(lx, 0)
          ctx.lineTo(lx, HEIGHT)
          ctx.stroke()
        })
        ctx.restore()

        // Obstacles
        g.obstacles.forEach((o) => {
          ctx.save()
          ctx.translate(o.x, o.y)

          if (o.type === 'nitro') {
            ctx.shadowBlur = 16
            ctx.shadowColor = '#00d4ff'
            ctx.fillStyle = '#082f49'
            ctx.strokeStyle = '#00d4ff'
            ctx.lineWidth = 2.5
            ctx.beginPath()
            ctx.arc(0, 0, 17, 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
            ctx.shadowBlur = 0
            ctx.fillStyle = '#e0f2fe'
            ctx.font = '700 12px sans-serif'
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText('N2O', 0, 1)
          } else if (o.type === 'barrier') {
            ctx.fillStyle = '#1e293b'
            ctx.strokeStyle = '#f59e0b'
            ctx.lineWidth = 2
            ctx.fillRect(-24, -12, 48, 24)
            ctx.strokeRect(-24, -12, 48, 24)
            ctx.fillStyle = '#f59e0b'
            for (let b = -18; b <= 12; b += 12) {
              ctx.fillRect(b, -8, 6, 16)
            }
          } else if (o.type === 'police') {
            // Drop shadow
            ctx.fillStyle = 'rgba(0,0,0,0.45)'
            ctx.fillRect(-17, -25, 38, 58)
            // Cruiser hull
            ctx.fillStyle = '#0f172a'
            ctx.strokeStyle = '#38bdf8'
            ctx.lineWidth = 1.5
            ctx.fillRect(-19, -29, 38, 58)
            ctx.strokeRect(-19, -29, 38, 58)
            ctx.fillStyle = '#e2e8f0'
            ctx.fillRect(-15, -8, 30, 18)
            // Windshield & lights
            ctx.fillStyle = '#020617'
            ctx.fillRect(-15, -22, 30, 12)
            const flashBlue = Math.floor(now / 130) % 2 === 0
            ctx.fillStyle = flashBlue ? '#3b82f6' : '#ef4444'
            ctx.fillRect(-12, -3, 12, 6)
            ctx.fillStyle = flashBlue ? '#ef4444' : '#3b82f6'
            ctx.fillRect(0, -3, 12, 6)
          } else {
            ctx.fillStyle = 'rgba(0,0,0,0.42)'
            ctx.fillRect(-16, -25, 36, 56)
            ctx.fillStyle = o.palette.body
            ctx.fillRect(-18, -28, 36, 56)
            ctx.fillStyle = '#090d16'
            ctx.fillRect(-14, -22, 28, 13)
            ctx.fillRect(-14, 11, 28, 10)
            ctx.fillStyle = o.palette.roof
            ctx.fillRect(-13, -7, 26, 16)
            ctx.fillStyle = '#fef08a'
            ctx.fillRect(-14, 26, 7, 3)
            ctx.fillRect(7, 26, 7, 3)
          }
          ctx.restore()
        })

        // Player Interceptor
        ctx.save()
        ctx.translate(g.carX, g.carY)
        ctx.rotate(g.tilt)

        // Headlight beams
        const beamGrad = ctx.createLinearGradient(0, -28, 0, -135)
        beamGrad.addColorStop(0, boosting ? 'rgba(0, 212, 255, 0.34)' : 'rgba(224, 242, 254, 0.16)')
        beamGrad.addColorStop(1, 'rgba(0, 212, 255, 0)')
        ctx.fillStyle = beamGrad
        ctx.beginPath()
        ctx.moveTo(-12, -28)
        ctx.lineTo(-42, -135)
        ctx.lineTo(42, -135)
        ctx.lineTo(12, -28)
        ctx.closePath()
        ctx.fill()

        if (boosting) {
          ctx.shadowBlur = 18
          ctx.shadowColor = '#00d4ff'
        }
        ctx.fillStyle = '#0f172a'
        ctx.strokeStyle = '#00d4ff'
        ctx.lineWidth = 2
        ctx.fillRect(-19, -29, 38, 58)
        ctx.strokeRect(-19, -29, 38, 58)
        ctx.shadowBlur = 0

        ctx.fillStyle = '#020617'
        ctx.fillRect(-14, -21, 28, 13)
        ctx.fillStyle = '#1e293b'
        ctx.fillRect(-13, -6, 26, 18)
        ctx.fillStyle = '#00d4ff'
        ctx.fillRect(-3, -25, 6, 50)
        ctx.fillStyle = '#ef4444'
        ctx.fillRect(-15, 27, 8, 3)
        ctx.fillRect(7, 27, 8, 3)
        ctx.restore()

        // Particles
        g.particles.forEach((p) => {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
          ctx.fillStyle = p.color
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
        })
        ctx.globalAlpha = 1

        // Score popups
        g.popups.forEach((pop) => {
          ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife)
          ctx.fillStyle = pop.color
          ctx.font = '700 12px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(pop.text, pop.x, pop.y)
        })
        ctx.globalAlpha = 1
      }

      g.hudTimer += dt
      if (g.hudTimer >= 0.08) {
        g.hudTimer = 0
        setScore(Math.floor(g.dist + g.carsAvoided * 25 + g.bonusScore))
        setBoostPct(Math.floor(g.boost))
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
        if (status === 'running') steerLeft()
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') steerRight()
      } else if (['ArrowUp', 'KeyW', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') setBoost(true)
      } else if (['KeyP', 'Escape'].includes(e.code) && (status === 'running' || status === 'paused')) {
        e.preventDefault()
        togglePause()
      } else if ((e.code === 'Space' || e.code === 'Enter') && (status === 'ready' || status === 'over')) {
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
  }, [status, start, togglePause, steerLeft, steerRight, setBoost])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Score <b>{score}</b></span>
        <span>Nitro <b>{boostPct}%</b></span>
        <span>Best <b>{best}</b></span>
        {status === 'running' && (
          <button className="btn ghost small" type="button" onClick={togglePause}>Pause</button>
        )}
      </div>
      {callouts.length > 0 && status === 'running' && (
        <div className="hint" aria-live="polite" style={{ minHeight: '1.2em' }}>
          {callouts[callouts.length - 1].text}
        </div>
      )}
      <div className="canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Road Escape game board"
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }}
        />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Crash! Game Over' : status === 'paused' ? 'Paused' : 'Road Escape'}</h3>
            {status === 'over' && (
              <p>
                Score: {score}.{newBest ? ' New high score!' : ''}
              </p>
            )}
            <button
              className="btn primary"
              type="button"
              onClick={() => (status === 'paused' ? togglePause() : start())}
            >
              {status === 'paused' ? 'Resume' : status === 'over' ? 'Play again' : 'Start Engine'}
            </button>
            <p className="hint">A/D or Left/Right to steer. W / Up / Shift for Nitro Boost. P to pause.</p>
          </div>
        )}
      </div>
      <div className="dpad" style={{ gridTemplateColumns: '1fr 1fr 1fr', marginTop: '0.75rem' }}>
        <button className="btn" type="button" onClick={steerLeft}><Chevron dir="left" /> Steer Left</button>
        <button
          className="btn primary"
          type="button"
          onTouchStart={() => setBoost(true)}
          onTouchEnd={() => setBoost(false)}
          onMouseDown={() => setBoost(true)}
          onMouseUp={() => setBoost(false)}
          onMouseLeave={() => setBoost(false)}
        >
          Nitro
        </button>
        <button className="btn" type="button" onClick={steerRight}>Steer Right <Chevron dir="right" /></button>
      </div>
    </div>
  )
}
