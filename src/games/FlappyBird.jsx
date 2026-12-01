import { useCallback, useEffect, useRef, useState } from 'react'

const LOGICAL_W = 800
const LOGICAL_H = 420
const GROUND_Y = 355
const BIRD_R = 15

let actx = null
function sfx(freq, dur, type = 'sine', vol = 0.03) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)()
    const o = actx.createOscillator()
    const g = actx.createGain()
    const t = actx.currentTime
    o.type = type
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(50, freq * 1.35), t + dur)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(actx.destination)
    o.start(t)
    o.stop(t + dur)
  } catch {
    /* audio unavailable */
  }
}

export default function FlappyBird({ api }) {
  const canvasRef = useRef(null)
  const saved = useRef(api.loadSave() || { flights: 0, bestScore: 0 })
  const [status, setStatus] = useState('ready') // ready | running | paused | over
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)

  const stateRef = useRef({
    y: GROUND_Y * 0.48,
    vy: 0,
    tilt: 0,
    speed: 220,
    score: 0,
    pipes: [],
    spawnTimer: 1.2,
    scrollX: 0,
    particles: [],
    hudTimer: 0,
  })

  const makePipe = (x) => {
    const gapH = 128
    const minTop = 44
    const maxTop = GROUND_Y - gapH - 44
    const topH = minTop + Math.random() * Math.max(20, maxTop - minTop)
    return {
      x,
      w: 58,
      topH,
      gapH,
      passed: false,
    }
  }

  const freshState = () => ({
    y: GROUND_Y * 0.48,
    vy: 0,
    tilt: 0,
    speed: 220,
    score: 0,
    pipes: [makePipe(LOGICAL_W + 120), makePipe(LOGICAL_W + 390)],
    spawnTimer: 1.35,
    scrollX: 0,
    particles: [],
    hudTimer: 0,
  })

  const startFlight = useCallback(() => {
    stateRef.current = freshState()
    setScore(0)
    setNewBest(false)
    setStatus('running')
  }, [])

  const togglePause = useCallback(() => {
    setStatus((s) => (s === 'running' ? 'paused' : s === 'paused' ? 'running' : s))
  }, [])

  const flap = useCallback(() => {
    const g = stateRef.current
    g.vy = -370
    g.tilt = -0.45
    sfx(310, 0.08, 'triangle', 0.03)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const syncDpr = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(LOGICAL_W * dpr)
      canvas.height = Math.round(LOGICAL_H * dpr)
    }
    syncDpr()
    window.addEventListener('resize', syncDpr)
    return () => window.removeEventListener('resize', syncDpr)
  }, [])

  useEffect(() => {
    if (status !== 'running') return undefined
    let raf = 0
    let last = performance.now()
    let alive = true

    const crash = (g, birdX) => {
      alive = false
      sfx(125, 0.22, 'sawtooth', 0.045)
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18
        const spd = 75 + Math.random() * 175
        g.particles.push({
          x: birdX,
          y: g.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.4,
          maxLife: 0.4,
          color: i % 2 === 0 ? '#00d4ff' : '#f43f5e',
        })
      }
      const finalScore = g.score
      setScore(finalScore)
      saved.current = {
        flights: (saved.current.flights || 0) + 1,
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
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      const birdX = 185

      g.speed = Math.min(340, 220 + g.score * 3)
      g.scrollX = (g.scrollX + g.speed * dt) % 48

      g.vy += 1140 * dt
      g.y += g.vy * dt
      const targetTilt = Math.max(-0.55, Math.min(1.15, g.vy * 0.0022))
      g.tilt += (targetTilt - g.tilt) * Math.min(1, dt * 12)

      if (g.y - BIRD_R < 0) {
        g.y = BIRD_R
        g.vy = 0
      }

      if (g.y + BIRD_R >= GROUND_Y) {
        g.y = GROUND_Y - BIRD_R
        crash(g, birdX)
        return
      }

      g.spawnTimer -= dt
      if (g.spawnTimer <= 0) {
        g.pipes.push(makePipe(LOGICAL_W + 60))
        g.spawnTimer = Math.max(1.05, 1.42 - g.score * 0.01)
      }

      for (let i = g.pipes.length - 1; i >= 0; i--) {
        const p = g.pipes[i]
        p.x -= g.speed * dt

        if (!p.passed && p.x + p.w < birdX) {
          p.passed = true
          g.score += 1
          setScore(g.score)
          sfx(640, 0.06, 'sine', 0.022)
        }

        // Forgiving circle-rect check
        const hitX = birdX + BIRD_R - 3 > p.x && birdX - BIRD_R + 3 < p.x + p.w
        const hitTop = hitX && g.y - BIRD_R + 3 < p.topH
        const hitBottom = hitX && g.y + BIRD_R - 3 > p.topH + p.gapH
        if (hitTop || hitBottom) {
          crash(g, birdX)
          return
        }

        if (p.x + p.w < -80) {
          g.pipes.splice(i, 1)
        }
      }

      for (let i = g.particles.length - 1; i >= 0; i--) {
        const pt = g.particles[i]
        pt.x += pt.vx * dt
        pt.y += pt.vy * dt
        pt.life -= dt
        if (pt.life <= 0) g.particles.splice(i, 1)
      }

      if (ctx && canvas) {
        const sx = canvas.width / LOGICAL_W
        const sy = canvas.height / LOGICAL_H
        ctx.save()
        ctx.scale(sx, sy)

        const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H)
        bg.addColorStop(0, '#04070e')
        bg.addColorStop(1, '#0b162a')
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H)

        ctx.strokeStyle = 'rgba(0, 212, 255, 0.06)'
        ctx.lineWidth = 1
        for (let gx = -g.scrollX * 0.4; gx < LOGICAL_W; gx += 48) {
          ctx.beginPath()
          ctx.moveTo(gx, 0)
          ctx.lineTo(gx, GROUND_Y)
          ctx.stroke()
        }

        // Gates
        g.pipes.forEach((p) => {
          const botY = p.topH + p.gapH
          const botH = GROUND_Y - botY

          ctx.fillStyle = '#0d1b32'
          ctx.strokeStyle = '#00d4ff'
          ctx.lineWidth = 2

          ctx.fillRect(p.x, 0, p.w, p.topH)
          ctx.strokeRect(p.x, 0, p.w, p.topH)
          ctx.fillRect(p.x - 4, p.topH - 14, p.w + 8, 14)
          ctx.strokeRect(p.x - 4, p.topH - 14, p.w + 8, 14)

          ctx.fillRect(p.x, botY, p.w, botH)
          ctx.strokeRect(p.x, botY, p.w, botH)
          ctx.fillRect(p.x - 4, botY, p.w + 8, 14)
          ctx.strokeRect(p.x - 4, botY, p.w + 8, 14)
        })

        // Ground
        ctx.fillStyle = '#070c17'
        ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y)
        ctx.strokeStyle = '#00d4ff'
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(0, GROUND_Y)
        ctx.lineTo(LOGICAL_W, GROUND_Y)
        ctx.stroke()

        // Bird / Drone
        ctx.save()
        ctx.translate(birdX, g.y)
        ctx.rotate(g.tilt)
        ctx.shadowBlur = 14
        ctx.shadowColor = '#00d4ff'
        ctx.fillStyle = '#00d4ff'
        ctx.beginPath()
        ctx.arc(0, 0, BIRD_R, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
        ctx.fillStyle = '#07090d'
        ctx.beginPath()
        ctx.arc(6, -3, 4.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#e0f2fe'
        ctx.beginPath()
        ctx.arc(7.5, -4, 1.8, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()

        g.particles.forEach((pt) => {
          ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife)
          ctx.fillStyle = pt.color
          ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6)
        })
        ctx.globalAlpha = 1
        ctx.restore()
      }

      g.hudTimer += dt
      if (g.hudTimer >= 0.08) {
        g.hudTimer = 0
        setScore(g.score)
      }

      raf = requestAnimationFrame(loop)
    }

    raf = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [status, api])

  useEffect(() => {
    const onKeyDown = (e) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) {
        e.preventDefault()
        if (status === 'running') flap()
        else if (status === 'ready' || status === 'over') startFlight()
      } else if (e.code === 'Enter' && (status === 'ready' || status === 'over')) {
        e.preventDefault()
        startFlight()
      } else if (e.code === 'KeyP' && (status === 'running' || status === 'paused')) {
        e.preventDefault()
        togglePause()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [status, startFlight, togglePause, flap])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Score <b>{score}</b></span>
        <span>Best <b>{best}</b></span>
        {status === 'running' && (
          <button className="btn ghost small" type="button" onClick={togglePause}>Pause</button>
        )}
      </div>
      <div className="canvas-wrap">
        <canvas
          ref={canvasRef}
          aria-label="Flappy Bird game board"
          onPointerDown={() => {
            if (status === 'running') flap()
          }}
          style={{ width: '100%', aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}`, height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }}
        />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Down!' : status === 'paused' ? 'Paused' : 'Flappy Bird'}</h3>
            {status === 'over' && (
              <p>
                Score: {score}.{newBest ? ' New best!' : ''}
              </p>
            )}
            <button
              className="btn primary"
              type="button"
              onClick={() => (status === 'paused' ? togglePause() : startFlight())}
            >
              {status === 'paused' ? 'Resume' : status === 'over' ? 'Fly Again' : 'Start Flight'}
            </button>
            <p className="hint">Space / W / Up or Click to flap between gates. P to pause.</p>
          </div>
        )}
      </div>
    </div>
  )
}
