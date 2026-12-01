import { useCallback, useEffect, useRef, useState } from 'react'

const WIDTH = 640
const HEIGHT = 360
const GROUND_Y = 285
const CUBE_SIZE = 28

let actx = null
function sfx(freq, dur, type = 'square', vol = 0.03) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const o = actx.createOscillator()
    const g = actx.createGain()
    const t = actx.currentTime
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(45, freq * 0.45), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + dur)
  } catch {
    /* audio unavailable */
  }
}

export default function GeometryDash({ api }) {
  const canvasRef = useRef(null)
  const saved = useRef(api.loadSave() || { attempts: 0, bestScore: 0 })
  const [status, setStatus] = useState('ready') // ready | running | paused | over
  const [score, setScore] = useState(0)
  const [attempt, setAttempt] = useState(1)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)

  const stateRef = useRef({
    y: GROUND_Y - CUBE_SIZE,
    vy: 0,
    rot: 0,
    grounded: true,
    jumpHeld: false,
    speed: 310,
    dist: 0,
    obstacles: [],
    particles: [],
    nextSpawnX: WIDTH + 120,
    scrollX: 0,
    beatTimer: 0,
    beatStep: 0,
    hudTimer: 0,
    pulse: 0,
  })

  const makePattern = (startX) => {
    const pattern = Math.floor(Math.random() * 5)
    const items = []
    if (pattern === 0) {
      // Single spike
      items.push({ kind: 'spike', x: startX, y: GROUND_Y, w: 26, h: 28 })
      return { items, nextX: startX + 230 + Math.random() * 70 }
    }
    if (pattern === 1) {
      // Double spike hop
      items.push({ kind: 'spike', x: startX, y: GROUND_Y, w: 24, h: 26 })
      items.push({ kind: 'spike', x: startX + 26, y: GROUND_Y, w: 24, h: 26 })
      return { items, nextX: startX + 265 + Math.random() * 80 }
    }
    if (pattern === 2) {
      // Block platform with spike after
      items.push({ kind: 'block', x: startX, y: GROUND_Y - 34, w: 72, h: 34 })
      items.push({ kind: 'spike', x: startX + 125, y: GROUND_Y, w: 26, h: 28 })
      return { items, nextX: startX + 280 + Math.random() * 70 }
    }
    if (pattern === 3) {
      // Cyan jump pad over a tall spike
      items.push({ kind: 'pad', x: startX, y: GROUND_Y - 8, w: 30, h: 8 })
      items.push({ kind: 'spike', x: startX + 115, y: GROUND_Y, w: 28, h: 36 })
      return { items, nextX: startX + 290 + Math.random() * 75 }
    }
    // Stepped blocks
    items.push({ kind: 'block', x: startX, y: GROUND_Y - 30, w: 60, h: 30 })
    items.push({ kind: 'block', x: startX + 110, y: GROUND_Y - 58, w: 64, h: 58 })
    return { items, nextX: startX + 310 + Math.random() * 80 }
  }

  const freshState = () => {
    const obstacles = []
    let cursor = WIDTH + 160
    for (let i = 0; i < 6; i++) {
      const built = makePattern(cursor)
      obstacles.push(...built.items)
      cursor = built.nextX
    }
    return {
      y: GROUND_Y - CUBE_SIZE,
      vy: 0,
      rot: 0,
      grounded: true,
      jumpHeld: false,
      speed: 310,
      dist: 0,
      obstacles,
      particles: [],
      nextSpawnX: cursor,
      scrollX: 0,
      beatTimer: 0,
      beatStep: 0,
      hudTimer: 0,
      pulse: 0,
    }
  }

  const startRun = useCallback(() => {
    stateRef.current = freshState()
    setAttempt((a) => a + 1)
    setScore(0)
    setNewBest(false)
    setStatus('running')
  }, [])

  const togglePause = useCallback(() => {
    setStatus((s) => {
      if (s === 'running') {
        stateRef.current.jumpHeld = false
        return 'paused'
      }
      if (s === 'paused') return 'running'
      return s
    })
  }, [])

  const performJump = useCallback((boostLaunch = false) => {
    const g = stateRef.current
    if (boostLaunch) {
      g.vy = -590
      g.grounded = false
      sfx(520, 0.12, 'triangle', 0.035)
      return
    }
    if (g.grounded) {
      g.vy = -445
      g.grounded = false
      sfx(340, 0.08, 'square', 0.025)
    }
  }, [])

  useEffect(() => {
    if (status !== 'running') return undefined
    let raf = 0
    let last = performance.now()
    let alive = true

    const crash = (g, cubeX) => {
      alive = false
      sfx(130, 0.24, 'sawtooth', 0.045)
      for (let i = 0; i < 20; i++) {
        const ang = (Math.PI * 2 * i) / 20
        const spd = 70 + Math.random() * 180
        g.particles.push({
          x: cubeX + CUBE_SIZE / 2,
          y: g.y + CUBE_SIZE / 2,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.45,
          maxLife: 0.45,
          color: i % 2 === 0 ? '#00d4ff' : '#f43f5e',
        })
      }

      const finalScore = Math.floor(g.dist)
      setScore(finalScore)
      saved.current = {
        attempts: (saved.current.attempts || 0) + 1,
        bestScore: Math.max(saved.current.bestScore || 0, finalScore),
      }
      api.saveGame(saved.current)
      const isBest = api.submitScore(finalScore)
      setNewBest(isBest)
      setBest(api.getBest())
      setStatus('over')
    }

    const loop = (now) => {
      if (!alive) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      const g = stateRef.current
      const ctx = canvasRef.current?.getContext('2d')
      const cubeX = 115

      // Subtle rhythm pulse
      g.beatTimer += dt
      const beatInterval = 0.46
      if (g.beatTimer >= beatInterval) {
        g.beatTimer -= beatInterval
        g.beatStep = (g.beatStep + 1) % 4
        g.pulse = 1
        sfx(g.beatStep === 0 ? 110 : 165, 0.045, 'sine', 0.015)
      }
      g.pulse = Math.max(0, g.pulse - dt * 3.5)

      g.speed = Math.min(480, 310 + Math.floor(g.dist / 250) * 16)
      const dx = g.speed * dt
      g.dist += dx * 0.06
      g.scrollX = (g.scrollX + dx) % 48

      // Auto-hop when holding jump on ground
      if (g.jumpHeld && g.grounded) {
        performJump(false)
      }

      const prevBottom = g.y + CUBE_SIZE
      g.vy += 1420 * dt
      g.y += g.vy * dt
      g.grounded = false

      // Spawn ahead
      let maxRight = g.obstacles.reduce((m, o) => Math.max(m, o.x + o.w), 0)
      while (maxRight < WIDTH + 520) {
        const built = makePattern(Math.max(WIDTH + 120, maxRight + 170))
        g.obstacles.push(...built.items)
        maxRight = built.nextX
      }

      // Update & collide with obstacles
      const pad = 5
      const cLeft = cubeX + pad
      const cRight = cubeX + CUBE_SIZE - pad
      const cTop = g.y + pad
      const cBottom = g.y + CUBE_SIZE - pad

      for (let i = g.obstacles.length - 1; i >= 0; i--) {
        const o = g.obstacles[i]
        o.x -= dx

        if (o.kind === 'pad') {
          const hitPad = cRight > o.x && cLeft < o.x + o.w && cBottom > o.y && cTop < o.y + o.h
          if (hitPad) {
            performJump(true)
            g.obstacles.splice(i, 1)
            continue
          }
        } else if (o.kind === 'block') {
          const overlapX = cRight > o.x + 2 && cLeft < o.x + o.w - 2
          const landedOnTop = overlapX && g.vy >= 0 && prevBottom <= o.y + 10 && g.y + CUBE_SIZE >= o.y
          if (landedOnTop) {
            g.y = o.y - CUBE_SIZE
            g.vy = 0
            g.grounded = true
          } else if (overlapX && cBottom > o.y + 6 && cTop < o.y + o.h) {
            crash(g, cubeX)
            return
          }
        } else if (o.kind === 'spike') {
          // Forgiving triangular hitbox
          const sLeft = o.x + 6
          const sRight = o.x + o.w - 6
          const sTop = o.y - o.h + 7
          if (cRight > sLeft && cLeft < sRight && cBottom > sTop && cTop < o.y) {
            crash(g, cubeX)
            return
          }
        }

        if (o.x + o.w < -80) {
          g.obstacles.splice(i, 1)
        }
      }

      // Ground plane
      if (g.y >= GROUND_Y - CUBE_SIZE) {
        g.y = GROUND_Y - CUBE_SIZE
        g.vy = 0
        g.grounded = true
      }

      if (g.grounded) {
        const nearestRight = Math.round(g.rot / (Math.PI / 2)) * (Math.PI / 2)
        g.rot += (nearestRight - g.rot) * Math.min(1, dt * 18)
      } else {
        g.rot += 6.2 * dt
      }

      for (let i = g.particles.length - 1; i >= 0; i--) {
        const p = g.particles[i]
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 420 * dt
        p.life -= dt
        if (p.life <= 0) g.particles.splice(i, 1)
      }

      if (ctx) {
        const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT)
        bg.addColorStop(0, '#04070e')
        bg.addColorStop(1, '#0b1528')
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        // Subtle background grid
        ctx.strokeStyle = `rgba(0, 212, 255, ${0.06 + g.pulse * 0.06})`
        ctx.lineWidth = 1
        for (let gx = -g.scrollX * 0.5; gx < WIDTH; gx += 48) {
          ctx.beginPath()
          ctx.moveTo(gx, 0)
          ctx.lineTo(gx, GROUND_Y)
          ctx.stroke()
        }
        for (let gy = 48; gy < GROUND_Y; gy += 48) {
          ctx.beginPath()
          ctx.moveTo(0, gy)
          ctx.lineTo(WIDTH, gy)
          ctx.stroke()
        }

        // Ground deck & neon horizon line
        ctx.fillStyle = '#070c17'
        ctx.fillRect(0, GROUND_Y, WIDTH, HEIGHT - GROUND_Y)
        ctx.strokeStyle = '#00d4ff'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(0, GROUND_Y)
        ctx.lineTo(WIDTH, GROUND_Y)
        ctx.stroke()

        // Obstacles
        g.obstacles.forEach((o) => {
          if (o.kind === 'pad') {
            ctx.save()
            ctx.shadowBlur = 12
            ctx.shadowColor = '#00d4ff'
            ctx.fillStyle = '#00d4ff'
            ctx.fillRect(o.x, o.y, o.w, o.h)
            ctx.restore()
          } else if (o.kind === 'block') {
            ctx.fillStyle = '#0f1b33'
            ctx.strokeStyle = '#38bdf8'
            ctx.lineWidth = 2
            ctx.fillRect(o.x, o.y, o.w, o.h)
            ctx.strokeRect(o.x, o.y, o.w, o.h)
          } else if (o.kind === 'spike') {
            ctx.save()
            ctx.shadowBlur = 10
            ctx.shadowColor = '#f43f5e'
            ctx.fillStyle = '#1f0912'
            ctx.strokeStyle = '#f43f5e'
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(o.x, o.y)
            ctx.lineTo(o.x + o.w / 2, o.y - o.h)
            ctx.lineTo(o.x + o.w, o.y)
            ctx.closePath()
            ctx.fill()
            ctx.stroke()
            ctx.restore()
          }
        })

        // Player cube
        ctx.save()
        ctx.translate(cubeX + CUBE_SIZE / 2, g.y + CUBE_SIZE / 2)
        ctx.rotate(g.rot)
        ctx.shadowBlur = 16
        ctx.shadowColor = '#00d4ff'
        ctx.fillStyle = '#082f49'
        ctx.strokeStyle = '#00d4ff'
        ctx.lineWidth = 2.5
        ctx.fillRect(-CUBE_SIZE / 2, -CUBE_SIZE / 2, CUBE_SIZE, CUBE_SIZE)
        ctx.strokeRect(-CUBE_SIZE / 2, -CUBE_SIZE / 2, CUBE_SIZE, CUBE_SIZE)
        ctx.shadowBlur = 0
        ctx.fillStyle = '#e0f2fe'
        ctx.fillRect(-6, -6, 12, 12)
        ctx.restore()

        // Particles
        g.particles.forEach((p) => {
          ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
          ctx.fillStyle = p.color
          ctx.fillRect(p.x - 3, p.y - 3, 6, 6)
        })
        ctx.globalAlpha = 1
      }

      g.hudTimer += dt
      if (g.hudTimer >= 0.08) {
        g.hudTimer = 0
        setScore(Math.floor(g.dist))
      }

      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [status, api, performJump])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') {
          stateRef.current.jumpHeld = true
          performJump(false)
        } else if (status === 'ready' || status === 'over') {
          startRun()
        }
      } else if (e.code === 'Enter' && (status === 'ready' || status === 'over')) {
        e.preventDefault()
        startRun()
      } else if (e.code === 'KeyP' && (status === 'running' || status === 'paused')) {
        e.preventDefault()
        togglePause()
      }
    }
    const onKeyUp = (e) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
        stateRef.current.jumpHeld = false
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [status, startRun, togglePause, performJump])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Score <b>{score}</b></span>
        <span>Attempt <b>#{attempt}</b></span>
        <span>Best <b>{best}</b></span>
        {status === 'running' && (
          <button className="btn ghost small" type="button" onClick={togglePause}>Pause</button>
        )}
      </div>
      <div className="canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Geometry Dash game board"
          onPointerDown={() => {
            if (status === 'running') {
              stateRef.current.jumpHeld = true
              performJump(false)
            }
          }}
          onPointerUp={() => {
            stateRef.current.jumpHeld = false
          }}
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }}
        />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Crashed!' : status === 'paused' ? 'Paused' : 'Geometry Dash'}</h3>
            {status === 'over' && (
              <p>
                Attempt #{attempt} · Score: {score}.{newBest ? ' New best!' : ''}
              </p>
            )}
            <button
              className="btn primary"
              type="button"
              onClick={() => (status === 'paused' ? togglePause() : startRun())}
            >
              {status === 'paused' ? 'Resume' : status === 'over' ? 'Try Again' : 'Start Run'}
            </button>
            <p className="hint">Space / W / Up or Click to jump (hold to auto-hop). P to pause.</p>
          </div>
        )}
      </div>
    </div>
  )
}
