import { useEffect, useRef, useState } from 'react'
import { fmtClock } from '../lib/format'

const MODES = {
  focus: { label: 'Focus', min: 25 },
  short: { label: 'Short break', min: 5 },
  long: { label: 'Long break', min: 15 },
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    ;[0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = 880
      g.gain.setValueAtTime(0.08, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.2)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + t)
      o.stop(ctx.currentTime + t + 0.2)
    })
    setTimeout(() => ctx.close(), 1500)
  } catch {
    /* audio unavailable */
  }
}

export default function Pomodoro({ api }) {
  const [mode, setMode] = useState('focus')
  const [remaining, setRemaining] = useState(MODES.focus.min * 60000)
  const [running, setRunning] = useState(false)
  const [done, setDone] = useState(false)
  const totals = useRef(api.loadSave() || { sessions: 0, minutes: 0 })
  const [stats, setStats] = useState(totals.current)
  const endAt = useRef(0)

  const choose = (m) => {
    setMode(m)
    setRunning(false)
    setDone(false)
    setRemaining(MODES[m].min * 60000)
  }

  const toggle = () => {
    if (running) {
      setRunning(false)
      return
    }
    setDone(false)
    endAt.current = Date.now() + remaining
    setRunning(true)
  }

  useEffect(() => {
    if (!running) return undefined
    const id = setInterval(() => {
      const left = endAt.current - Date.now()
      if (left > 0) {
        setRemaining(left)
        return
      }
      setRemaining(0)
      setRunning(false)
      setDone(true)
      beep()
      if (mode === 'focus') {
        totals.current = {
          sessions: totals.current.sessions + 1,
          minutes: totals.current.minutes + MODES.focus.min,
        }
        api.saveGame(totals.current)
        setStats(totals.current)
      }
    }, 250)
    return () => clearInterval(id)
  }, [running, mode, api])

  const total = MODES[mode].min * 60000
  const pct = 1 - remaining / total
  const R = 92
  const C = 2 * Math.PI * R

  return (
    <div className="pomo">
      <div className="tabs" role="tablist">
        {Object.entries(MODES).map(([k, m]) => (
          <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'active' : ''} onClick={() => choose(k)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="ring">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r={R} className="ring-bg" />
          <circle
            cx="100" cy="100" r={R}
            className="ring-fg"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct)}
            transform="rotate(-90 100 100)"
          />
        </svg>
        <div className="ring-text" role="timer" aria-live="off">{fmtClock(remaining)}</div>
      </div>
      {done && <p className="hint ok">Time is up. {mode === 'focus' ? 'Take a break.' : 'Ready for another focus round?'}</p>}
      <div className="row">
        <button className="btn primary" onClick={toggle}>{running ? 'Pause' : remaining < total ? 'Resume' : 'Start'}</button>
        <button className="btn" onClick={() => choose(mode)}>Reset</button>
      </div>
      <p className="hint">Completed focus sessions: {stats.sessions} ({stats.minutes} minutes)</p>
    </div>
  )
}
