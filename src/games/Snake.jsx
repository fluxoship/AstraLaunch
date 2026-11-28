import { useCallback, useEffect, useRef, useState } from 'react'

function Chevron({ dir }) {
  const rot = { up: 0, right: 90, down: 180, left: 270 }[dir]
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style={{ transform: `rotate(${rot}deg)` }}>
      <path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square" />
    </svg>
  )
}

const N = 20
const CELL = 20
const SIZE = N * CELL

const spawn = (snake) => {
  for (let i = 0; i < 200; i++) {
    const p = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }
    if (!snake.some((s) => s.x === p.x && s.y === p.y)) return p
  }
  return { x: 0, y: 0 }
}

const fresh = () => {
  const snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]
  return { snake, dir: { x: 1, y: 0 }, next: { x: 1, y: 0 }, food: spawn(snake), score: 0 }
}

export default function Snake({ api }) {
  const canvasRef = useRef(null)
  const game = useRef(fresh())
  const totals = useRef(api.loadSave() || { runs: 0, apples: 0 })
  const [status, setStatus] = useState('ready') // ready | running | over
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(api.getBest())
  const [newBest, setNewBest] = useState(false)

  const draw = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const g = game.current
    ctx.fillStyle = '#0a0c0f'
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.strokeStyle = 'rgba(57,255,20,0.07)'
    ctx.lineWidth = 1
    for (let i = 1; i < N; i++) {
      ctx.beginPath()
      ctx.moveTo(i * CELL + 0.5, 0)
      ctx.lineTo(i * CELL + 0.5, SIZE)
      ctx.moveTo(0, i * CELL + 0.5)
      ctx.lineTo(SIZE, i * CELL + 0.5)
      ctx.stroke()
    }
    ctx.shadowBlur = 12
    ctx.shadowColor = '#ef4444'
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(g.food.x * CELL + 4, g.food.y * CELL + 4, CELL - 8, CELL - 8)
    ctx.shadowColor = '#22ff55'
    g.snake.forEach((p, i) => {
      ctx.fillStyle = i === 0 ? '#d6ffc9' : '#22ff55'
      ctx.fillRect(p.x * CELL + 2, p.y * CELL + 2, CELL - 4, CELL - 4)
    })
    ctx.shadowBlur = 0
  }, [])

  const start = useCallback(() => {
    game.current = fresh()
    setScore(0)
    setNewBest(false)
    setStatus('running')
    draw()
  }, [draw])

  const turn = useCallback((dx, dy) => {
    const g = game.current
    if (g.dir.x === -dx && g.dir.y === -dy) return // no instant reversal
    g.next = { x: dx, y: dy }
  }, [])

  useEffect(draw, [draw])

  // Game loop
  useEffect(() => {
    if (status !== 'running') return undefined
    let timer
    let alive = true

    const step = () => {
      const g = game.current
      g.dir = g.next
      const head = { x: g.snake[0].x + g.dir.x, y: g.snake[0].y + g.dir.y }
      const hitWall = head.x < 0 || head.y < 0 || head.x >= N || head.y >= N
      if (hitWall || g.snake.some((p) => p.x === head.x && p.y === head.y)) {
        alive = false
        totals.current = { runs: totals.current.runs + 1, apples: totals.current.apples }
        api.saveGame(totals.current)
        const isBest = api.submitScore(g.score)
        setNewBest(isBest)
        setBest(api.getBest())
        setStatus('over')
        return
      }
      g.snake.unshift(head)
      if (head.x === g.food.x && head.y === g.food.y) {
        g.score += 10
        totals.current = { ...totals.current, apples: totals.current.apples + 1 }
        g.food = spawn(g.snake)
        setScore(g.score)
      } else {
        g.snake.pop()
      }
      draw()
      timer = setTimeout(step, Math.max(55, 120 - g.score / 3))
    }

    timer = setTimeout(step, 120)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [status, api, draw])

  // Keyboard
  useEffect(() => {
    const onKey = (e) => {
      const map = {
        ArrowUp: [0, -1], KeyW: [0, -1],
        ArrowDown: [0, 1], KeyS: [0, 1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0],
        ArrowRight: [1, 0], KeyD: [1, 0],
      }
      if (map[e.code]) {
        e.preventDefault()
        turn(...map[e.code])
      } else if ((e.code === 'Space' || e.code === 'Enter') && status !== 'running') {
        e.preventDefault()
        start()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, start, turn])

  // Swipe
  const touch = useRef(null)
  const onTouchStart = (e) => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY }
  }
  const onTouchEnd = (e) => {
    if (!touch.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touch.current.x
    const dy = t.clientY - touch.current.y
    touch.current = null
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0)
    else turn(0, dy > 0 ? 1 : -1)
  }

  return (
    <div className="snake">
      <div className="stats-row">
        <span>Score <b>{score}</b></span>
        <span>Best <b>{best}</b></span>
      </div>
      <div className="canvas-wrap" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-label="Snake board" />
        {status !== 'running' && (
          <div className="overlay">
            <h3>{status === 'over' ? 'Game over' : 'Neon Snake'}</h3>
            {status === 'over' && (
              <p>
                You scored {score}.{newBest ? ' New personal best!' : ''}
              </p>
            )}
            <button className="btn primary" onClick={start}>
              {status === 'over' ? 'Play again' : 'Start'}
            </button>
            <p className="hint">Arrow keys or WASD. Swipe on touch screens.</p>
          </div>
        )}
      </div>
      <div className="dpad" aria-label="Direction controls">
        <button onClick={() => turn(0, -1)} aria-label="Up"><Chevron dir="up" /></button>
        <button onClick={() => turn(-1, 0)} aria-label="Left"><Chevron dir="left" /></button>
        <button onClick={() => turn(1, 0)} aria-label="Right"><Chevron dir="right" /></button>
        <button onClick={() => turn(0, 1)} aria-label="Down"><Chevron dir="down" /></button>
      </div>
    </div>
  )
}
