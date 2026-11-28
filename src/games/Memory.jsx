import { useEffect, useRef, useState } from 'react'

const SYMBOLS = ['diamond', 'circle', 'triangle', 'square', 'star', 'cross', 'hexagon', 'ring']

function Shape({ name }) {
  const common = { fill: 'currentColor' }
  const body = {
    diamond: <polygon points="12,2 22,12 12,22 2,12" {...common} />,
    circle: <circle cx="12" cy="12" r="9" {...common} />,
    triangle: <polygon points="12,3 22,21 2,21" {...common} />,
    square: <rect x="3" y="3" width="18" height="18" {...common} />,
    star: <polygon points="12,2 15,9 22,9.5 16.5,14 18.5,22 12,17.5 5.5,22 7.5,14 2,9.5 9,9" {...common} />,
    cross: <polygon points="9,2 15,2 15,9 22,9 22,15 15,15 15,22 9,22 9,15 2,15 2,9 9,9" {...common} />,
    hexagon: <polygon points="12,2 21,7 21,17 12,22 3,17 3,7" {...common} />,
    ring: <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="4" />,
  }[name]
  return <svg viewBox="0 0 24 24" width="60%" height="60%" aria-hidden="true">{body}</svg>
}

function deal() {
  const cards = [...SYMBOLS, ...SYMBOLS].map((s, i) => ({ id: i, s, open: false, done: false }))
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

export default function Memory({ api }) {
  const [cards, setCards] = useState(deal)
  const [moves, setMoves] = useState(0)
  const [secs, setSecs] = useState(0)
  const [started, setStarted] = useState(false)
  const [result, setResult] = useState(null)
  const [best, setBest] = useState(api.getBest())
  const totals = useRef(api.loadSave() || { plays: 0, bestMoves: 0 })
  const lock = useRef(false)
  const picked = useRef([])
  const timeouts = useRef([])

  useEffect(() => {
    if (!started || result) return undefined
    const id = setInterval(() => setSecs((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [started, result])

  useEffect(() => () => timeouts.current.forEach(clearTimeout), [])

  const reset = () => {
    timeouts.current.forEach(clearTimeout)
    lock.current = false
    picked.current = []
    setCards(deal())
    setMoves(0)
    setSecs(0)
    setStarted(false)
    setResult(null)
  }

  const flip = (i) => {
    const card = cards[i]
    if (lock.current || card.open || card.done || result) return
    setStarted(true)
    const next = cards.map((c, idx) => (idx === i ? { ...c, open: true } : c))
    picked.current.push(i)
    setCards(next)
    if (picked.current.length < 2) return

    const [a, b] = picked.current
    picked.current = []
    const nextMoves = moves + 1
    setMoves(nextMoves)

    if (next[a].s === next[b].s) {
      const matched = next.map((c, idx) => (idx === a || idx === b ? { ...c, done: true } : c))
      setCards(matched)
      if (matched.every((c) => c.done)) {
        const score = Math.max(50, 1000 - nextMoves * 25 - secs * 3)
        const isBest = api.submitScore(score)
        totals.current = {
          plays: totals.current.plays + 1,
          bestMoves: totals.current.bestMoves ? Math.min(totals.current.bestMoves, nextMoves) : nextMoves,
        }
        api.saveGame(totals.current)
        setBest(api.getBest())
        setResult({ score, moves: nextMoves, secs, isBest })
      }
    } else {
      lock.current = true
      timeouts.current.push(
        setTimeout(() => {
          setCards((cur) => cur.map((c, idx) => (idx === a || idx === b ? { ...c, open: false } : c)))
          lock.current = false
        }, 700),
      )
    }
  }

  return (
    <div className="memory">
      <div className="stats-row">
        <span>Moves <b>{moves}</b></span>
        <span>Time <b>{secs}s</b></span>
        <span>Best <b>{best}</b></span>
      </div>
      <div className="memory-grid">
        {cards.map((c, i) => (
          <button
            key={c.id}
            className={`mcard ${c.open || c.done ? 'open' : ''} ${c.done ? 'done' : ''}`}
            onClick={() => flip(i)}
            aria-label={c.open || c.done ? `Card ${c.s}` : 'Hidden card'}
          >
            <span>{(c.open || c.done) && <Shape name={c.s} />}</span>
          </button>
        ))}
      </div>
      {result && (
        <div className="result">
          <h3>Cleared in {result.moves} moves</h3>
          <p>
            {result.score} points in {result.secs}s.{result.isBest ? ' New personal best!' : ''}
          </p>
        </div>
      )}
      <button className="btn" onClick={reset}>{result ? 'Deal again' : 'Restart'}</button>
    </div>
  )
}
