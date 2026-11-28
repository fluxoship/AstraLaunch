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

export default function DriftHunters({ api }) {
  const canvasRef = useRef(null)
  const totals = useRef(api.loadSave() || { runs: 0, maxScore: 0, totalDriftPoints: 0 })
  const [status, setStatus] = useState('ready') // ready | running | over
  const [score, setScore] = useState(0)
  const [driftCombo, setDriftCombo] = useState(0)
  const [multiplier, setMultiplier] = useState(1)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)

  const gameState = useRef({
    carX: 240,
    carY: 480,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    speed: 0,
    maxSpeed: 8,
    accel: 0.15,
    friction: 0.98,
    steerSpeed: 0.05,
    driftAngle: 0,
    isDrifting: false,
    currentDriftScore: 0,
    comboMultiplier: 1,
    dist: 0,
    trackOffset: 0,
    curve: 0,
    particles: [],
    keys: {},
  })

  const freshGame = () => ({
    carX: 240,
    carY: 480,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    speed: 0,
    maxSpeed: 8,
    accel: 0.15,
    friction: 0.98,
    steerSpeed: 0.05,
    driftAngle: 0,
    isDrifting: false,
    currentDriftScore: 0,
    comboMultiplier: 1,
    dist: 0,
    trackOffset: 0,
    curve: 0,
    particles: [],
    keys: {},
  })

  const start = useCallback(() => {
    gameState.current = freshGame()
    setScore(0)
    setDriftCombo(0)
    setMultiplier(1)
    setNewBest(false)
    setStatus('running')
  }, [])

  const setKey = (action, val) => {
    gameState.current.keys[action] = val
  }

  useEffect(() => {
    if (status !== 'running') return undefined
    let reqId
    let alive = true

    const loop = () => {
      if (!alive) return
      const g = gameState.current
      const ctx = canvasRef.current?.getContext('2d')
      if (ctx) {
        const keys = g.keys

        let steerInput = 0
        if (keys.left) steerInput = -1
        if (keys.right) steerInput = 1

        let gasInput = keys.gas ? 1 : 0
        let brakeInput = keys.brake ? 1 : 0

        if (gasInput) {
          g.speed = Math.min(g.maxSpeed, g.speed + g.accel)
        } else {
          g.speed *= g.friction
        }

        if (brakeInput) {
          g.speed = Math.max(0, g.speed - 0.3)
        }

        if (steerInput !== 0 && g.speed > 0.5) {
          g.angle += steerInput * g.steerSpeed * (g.speed / g.maxSpeed)
        }

        const targetVx = Math.cos(g.angle) * g.speed
        const targetVy = Math.sin(g.angle) * g.speed

        const isHandbraking = brakeInput && steerInput !== 0
        const slipFactor = isHandbraking ? 0.85 : 0.94
        g.vx = g.vx * slipFactor + targetVx * (1 - slipFactor)
        g.vy = g.vy * slipFactor + targetVy * (1 - slipFactor)

        g.carX += g.vx
        g.carY += g.vy

        const velAngle = Math.atan2(g.vy, g.vx)
        let angleDiff = Math.abs(g.angle - velAngle)
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        angleDiff = Math.abs(angleDiff)

        const drifting = g.speed > 3 && angleDiff > 0.25 && steerInput !== 0
        g.isDrifting = drifting
        g.driftAngle = angleDiff

        if (drifting) {
          const driftGain = Math.floor(g.speed * angleDiff * 5)
          g.currentDriftScore += driftGain
          g.comboMultiplier = Math.min(10, 1 + Math.floor(g.currentDriftScore / 300))
          setDriftCombo(g.currentDriftScore)
          setMultiplier(g.comboMultiplier)

          if (Math.random() < 0.7) {
            g.particles.push({
              x: g.carX - Math.cos(g.angle) * 15 + (Math.random() - 0.5) * 10,
              y: g.carY - Math.sin(g.angle) * 15 + (Math.random() - 0.5) * 10,
              life: 20,
              size: 4 + Math.random() * 6,
            })
          }
        } else {
          if (g.currentDriftScore > 0) {
            const banked = g.currentDriftScore * g.comboMultiplier
            setScore((s) => s + banked)
            g.currentDriftScore = 0
            g.comboMultiplier = 1
            setDriftCombo(0)
            setMultiplier(1)
          }
        }

        g.dist += g.speed
        g.trackOffset = Math.sin(g.dist * 0.01) * 120

        const roadCenter = WIDTH / 2 + g.trackOffset
        const roadWidth = 220

        if (Math.abs(g.carX - roadCenter) > roadWidth / 2 - 15) {
          alive = false
          const finalScore = score + g.currentDriftScore * g.comboMultiplier
          setScore(finalScore)
          totals.current = {
            runs: totals.current.runs + 1,
            maxScore: Math.max(totals.current.maxScore, finalScore),
            totalDriftPoints: totals.current.totalDriftPoints + finalScore,
          }
          api.saveGame(totals.current)
          const isBest = api.submitScore(finalScore)
          setNewBest(isBest)
          setBest(api.getBest())
          setStatus('over')
          return
        }

        for (let i = g.particles.length - 1; i >= 0; i--) {
          const p = g.particles[i]
          p.life--
          p.size += 0.2
          if (p.life <= 0) g.particles.splice(i, 1)
        }

        ctx.fillStyle = '#0b0f19'
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        ctx.fillStyle = '#111827'
        ctx.fillRect(0, 0, WIDTH, HEIGHT)

        ctx.save()
        ctx.beginPath()
        for (let y = 0; y <= HEIGHT; y += 20) {
          const segDist = g.dist + (y - g.carY)
          const cx = WIDTH / 2 + Math.sin(segDist * 0.01) * 120
          if (y === 0) ctx.moveTo(cx - roadWidth / 2, y)
          else ctx.lineTo(cx - roadWidth / 2, y)
        }
        for (let y = HEIGHT; y >= 0; y -= 20) {
          const segDist = g.dist + (y - g.carY)
          const cx = WIDTH / 2 + Math.sin(segDist * 0.01) * 120
          ctx.lineTo(cx + roadWidth / 2, y)
        }
        ctx.closePath()
        ctx.fillStyle = '#1e293b'
        ctx.fill()

        ctx.strokeStyle = '#ef4444'
        ctx.lineWidth = 6
        ctx.beginPath()
        for (let y = 0; y <= HEIGHT; y += 40) {
          const segDist = g.dist + (y - g.carY)
          const cx = WIDTH / 2 + Math.sin(segDist * 0.01) * 120
          if (y === 0) ctx.moveTo(cx - roadWidth / 2, y)
          else ctx.lineTo(cx - roadWidth / 2, y)
        }
        ctx.stroke()
        ctx.restore()

        g.particles.forEach((p) => {
          ctx.fillStyle = `rgba(200, 200, 200, ${p.life / 30})`
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
          ctx.fill()
        })

        ctx.save()
        ctx.translate(g.carX, g.carY)
        ctx.rotate(g.angle + Math.PI / 2)

        if (g.isDrifting) {
          ctx.shadowBlur = 15
          ctx.shadowColor = '#38bdf8'
        }

        ctx.fillStyle = '#f97316'
        ctx.fillRect(-14, -26, 28, 52)
        ctx.fillStyle = '#0f172a'
        ctx.fillRect(-10, -16, 20, 12)
        ctx.fillStyle = '#111'
        ctx.fillRect(-18, -20, 6, 12)
        ctx.fillRect(12, -20, 6, 12)
        ctx.fillRect(-18, 10, 6, 12)
        ctx.fillRect(12, 10, 6, 12)
        ctx.restore()
      }
      reqId = requestAnimationFrame(loop)
    }

    reqId = requestAnimationFrame(loop)
    return () => {
      alive = false
      cancelAnimationFrame(reqId)
    }
  }, [status, score, api])

  useEffect(() => {
    const onKey = (e) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) {
        e.preventDefault()
        setKey('left', true)
      } else if (['ArrowRight', 'KeyD'].includes(e.code)) {
        e.preventDefault()
        setKey('right', true)
      } else if (['ArrowUp', 'KeyW'].includes(e.code)) {
        e.preventDefault()
        setKey('gas', true)
      } else if (e.code === 'Space') {
        e.preventDefault()
        setKey('brake', true)
      } else if (e.code === 'Enter' && status !== 'running') {
        e.preventDefault()
        start()
      }
    }
    const onKeyUp = (e) => {
      if (['ArrowLeft', 'KeyA'].includes(e.code)) setKey('left', false)
      else if (['ArrowRight', 'KeyD'].includes(e.code)) setKey('right', false)
      else if (['ArrowUp', 'KeyW'].includes(e.code)) setKey('gas', false)
      else if (e.code === 'Space') setKey('brake', false)
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [status, start])

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Score <b>{score + (gameState.current.currentDriftScore * gameState.current.comboMultiplier)}</b></span>
        <span>Drift Combo <b style={{ color: '#38bdf8' }}>{driftCombo}</b></span>
        <span>Multiplier <b style={{ color: '#f97316' }}>{multiplier}x</b></span>
        <span>Best <b>{best}</b></span>
      </div>
      <div className="canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Drift Hunters game board"
          style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6, border: '1px solid var(--line)' }}
        />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Wiped Out! Game Over' : 'Drift Hunters'}</h3>
            {status === 'over' && (
              <p>
                Final Score: {score}.{newBest ? ' New high score!' : ''}
              </p>
            )}
            <button className="btn primary" onClick={start}>
              {status === 'over' ? 'Play again' : 'Start Drifting'}
            </button>
            <p className="hint">A/D or Arrow keys to steer, W / Up for Gas, Space for Handbrake/Drift.</p>
          </div>
        )}
      </div>
      <div className="dpad" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr', marginTop: '0.75rem' }}>
        <button
          className="btn"
          onTouchStart={() => setKey('left', true)}
          onTouchEnd={() => setKey('left', false)}
          onMouseDown={() => setKey('left', true)}
          onMouseUp={() => setKey('left', false)}
        >
          <Chevron dir="left" /> Left
        </button>
        <button
          className="btn"
          onTouchStart={() => setKey('gas', true)}
          onTouchEnd={() => setKey('gas', false)}
          onMouseDown={() => setKey('gas', true)}
          onMouseUp={() => setKey('gas', false)}
        >
          ▲ Gas
        </button>
        <button
          className="btn primary"
          onTouchStart={() => setKey('brake', true)}
          onTouchEnd={() => setKey('brake', false)}
          onMouseDown={() => setKey('brake', true)}
          onMouseUp={() => setKey('brake', false)}
        >
          🛞 Drift
        </button>
        <button
          className="btn"
          onTouchStart={() => setKey('right', true)}
          onTouchEnd={() => setKey('right', false)}
          onMouseDown={() => setKey('right', true)}
          onMouseUp={() => setKey('right', false)}
        >
          Right <Chevron dir="right" />
        </button>
      </div>
    </div>
  )
}
