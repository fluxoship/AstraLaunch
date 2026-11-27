import { useEffect, useRef, useState } from 'react'

const ROUNDS = 5

const COPY = {
  idle: ['Click to start', 'Five rounds. Wait for green, then click as fast as you can.'],
  wait: ['Wait for green', 'Clicking now counts as too early.'],
  go: ['Click now', ''],
  early: ['Too early', 'Click to retry this round.'],
  between: ['', 'Click for the next round.'],
  done: ['', 'Click to play again.'],
}

export default function Reflex({ api }) {
  const [phase, setPhase] = useState('idle')
  const [times, setTimes] = useState([])
  const [best, setBest] = useState(api.getBest())
  const [summary, setSummary] = useState(null)
  const t0 = useRef(0)
  const timer = useRef(0)
  const totals = useRef(api.loadSave() || { runs: [] })
  const pressRef = useRef(() => {})

  useEffect(() => () => clearTimeout(timer.current), [])

  const arm = () => {
    setPhase('wait')
    timer.current = setTimeout(() => {
      t0.current = performance.now()
      setPhase('go')
    }, 1000 + Math.random() * 2500)
  }

  const finish = (all) => {
    const avg = Math.round(all.reduce((a, b) => a + b, 0) / all.length)
    const score = Math.max(0, 1000 - avg)
    const isBest = api.submitScore(score)
    totals.current = { runs: [...totals.current.runs, avg].slice(-10) }
    api.saveGame(totals.current)
    setBest(api.getBest())
    setSummary({ avg, score, isBest })
    setPhase('done')
  }

  const press = () => {
    if (phase === 'idle' || phase === 'done') {
      setTimes([])
      setSummary(null)
      arm()
    } else if (phase === 'wait') {
      clearTimeout(timer.current)
      setPhase('early')
    } else if (phase === 'early' || phase === 'between') {
      arm()
    } else if (phase === 'go') {
      const ms = Math.round(performance.now() - t0.current)
      const all = [...times, ms]
      setTimes(all)
      if (all.length >= ROUNDS) finish(all)
      else setPhase('between')
    }
  }
  pressRef.current = press

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        pressRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const last = times[times.length - 1]
  let [title, sub] = COPY[phase]
  if (phase === 'between') title = `${last} ms`
  if (phase === 'done') title = `${summary.avg} ms average`

  return (
    <div className="reflex">
      <div className="stats-row">
        <span>Round <b>{Math.min(times.length + (phase === 'wait' || phase === 'go' ? 1 : 0), ROUNDS) || 0}/{ROUNDS}</b></span>
        <span>Best <b>{best}</b></span>
      </div>
      <button className={`reflex-pad ${phase}`} onClick={press}>
        <strong>{title}</strong>
        <span>{sub}</span>
        {phase === 'done' && (
          <span>
            {summary.score} points.{summary.isBest ? ' New personal best!' : ''}
          </span>
        )}
      </button>
      {times.length > 0 && (
        <ul className="chips">
          {times.map((t, i) => (
            <li key={i} className="chip">{t} ms</li>
          ))}
        </ul>
      )}
    </div>
  )
}
