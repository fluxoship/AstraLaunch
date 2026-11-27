import { useEffect, useRef, useState } from 'react'

const compute = (a, b, op) => {
  switch (op) {
    case '+': return a + b
    case '−': return a - b
    case '×': return a * b
    case '÷': return b === 0 ? NaN : a / b
    default: return b
  }
}
const fmt = (n) => (Number.isFinite(n) ? String(+n.toPrecision(12)) : 'Error')

const KEYS = [
  ['C', '⌫', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['±', '0', '.', '='],
]

export default function Calculator({ api }) {
  const [s, setS] = useState({ disp: '0', acc: null, op: null, fresh: true })
  const [history, setHistory] = useState(() => api.loadSave()?.history || [])
  const press = useRef(() => {})

  const handle = (k) => {
    const bad = s.disp === 'Error'
    if (/^\d$/.test(k)) {
      setS({ ...s, disp: s.fresh || s.disp === '0' || bad ? k : s.disp + k, fresh: false })
    } else if (k === '.') {
      if (s.fresh || bad) setS({ ...s, disp: '0.', fresh: false })
      else if (!s.disp.includes('.')) setS({ ...s, disp: s.disp + '.' })
    } else if (k === 'C') {
      setS({ disp: '0', acc: null, op: null, fresh: true })
    } else if (k === '⌫') {
      if (s.fresh || bad) return
      setS({ ...s, disp: s.disp.length > 1 ? s.disp.slice(0, -1) : '0' })
    } else if (k === '±') {
      if (bad || s.disp === '0') return
      setS({ ...s, disp: s.disp.startsWith('-') ? s.disp.slice(1) : '-' + s.disp })
    } else if (k === '%') {
      if (bad) return
      setS({ ...s, disp: fmt(parseFloat(s.disp) / 100), fresh: true })
    } else if (['+', '−', '×', '÷'].includes(k)) {
      if (bad) return
      const cur = parseFloat(s.disp)
      if (s.op && !s.fresh) {
        const r = compute(s.acc, cur, s.op)
        setS({ disp: fmt(r), acc: r, op: k, fresh: true })
      } else {
        setS({ ...s, acc: cur, op: k, fresh: true })
      }
    } else if (k === '=') {
      if (!s.op || bad) return
      const cur = parseFloat(s.disp)
      const r = compute(s.acc, cur, s.op)
      const entry = `${fmt(s.acc)} ${s.op} ${fmt(cur)} = ${fmt(r)}`
      const next = [entry, ...history].slice(0, 15)
      setHistory(next)
      api.saveGame({ history: next })
      setS({ disp: fmt(r), acc: null, op: null, fresh: true })
    }
  }
  press.current = handle

  useEffect(() => {
    const onKey = (e) => {
      const map = { '*': '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'C', '+': '+', '.': '.', '%': '%', '=': '=' }
      const k = /^\d$/.test(e.key) ? e.key : map[e.key]
      if (k) {
        e.preventDefault()
        press.current(k)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const clearHistory = () => {
    setHistory([])
    api.saveGame({ history: [] })
  }

  return (
    <div className="calc">
      <div className="calc-main">
        <div className="calc-display" aria-live="polite">
          <small>{s.op ? `${fmt(s.acc)} ${s.op}` : ' '}</small>
          <output>{s.disp}</output>
        </div>
        <div className="calc-keys">
          {KEYS.flat().map((k) => (
            <button
              key={k}
              className={/[+−×÷=]/.test(k) ? 'op' : k === 'C' ? 'clear' : ''}
              onClick={() => handle(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      <aside className="calc-history">
        <div className="row between">
          <h3>Recent</h3>
          {history.length > 0 && <button className="btn small ghost" onClick={clearHistory}>Clear</button>}
        </div>
        {history.length === 0 ? (
          <p className="hint">Results show up here after you press =.</p>
        ) : (
          <ul>{history.map((h, i) => <li key={i}>{h}</li>)}</ul>
        )}
      </aside>
    </div>
  )
}
