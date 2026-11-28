import { useState } from 'react'
import { GAMES } from '../games'
import { useApp } from '../context/AppContext'
import { fmtDuration } from '../lib/format'
import { GameIcon } from './Icons'

const KINDS = [
  ['all', 'All'],
  ['game', 'Games'],
  ['utility', 'Utilities'],
]

function GameCard({ game, playtime, best }) {
  return (
    <a className="card" href={`#/game/${game.id}`}>
      <div className="tile"><GameIcon id={game.id} size={56} title={game.title} /></div>
      <div className="card-body">
        <div className="card-title">
          <h3>{game.title}</h3>
          <span className={`badge ${game.pvp ? 'pvp' : ''}`}>{game.category}</span>
        </div>
        <p>{game.blurb}</p>
        {(playtime > 0 || best > 0) && (
          <div className="card-stats">
            {playtime > 0 && <span>{fmtDuration(playtime)} played</span>}
            {best > 0 && <span>Best {best}</span>}
          </div>
        )}
      </div>
    </a>
  )
}

export default function Hub() {
  const { progress } = useApp()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')

  const needle = q.trim().toLowerCase()
  const list = GAMES.filter((g) => {
    if (kind !== 'all' && g.kind !== kind) return false
    return !needle || `${g.title} ${g.blurb} ${g.category} ${g.tags.join(' ')}`.toLowerCase().includes(needle)
  })

  return (
    <section aria-label="Game hub">
      <div className="filters">
        <input
          className="search"
          type="search"
          placeholder="Search games and tools"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search games and tools"
        />
        <div className="seg" role="group" aria-label="Type">
          {KINDS.map(([id, label]) => (
            <button key={id} className={kind === id ? 'active' : ''} onClick={() => setKind(id)} aria-pressed={kind === id}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="panel empty">
          <h2>Nothing matches</h2>
          <p>Try a different word or switch the filter.</p>
          <button className="btn" onClick={() => { setQ(''); setKind('all') }}>Clear search</button>
        </div>
      ) : (
        <div className="cards">
          {list.map((g) => (
            <GameCard key={g.id} game={g} playtime={progress.playtime[g.id] || 0} best={progress.best[g.id] || 0} />
          ))}
        </div>
      )}
    </section>
  )
}
