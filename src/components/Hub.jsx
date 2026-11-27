import { useMemo, useState } from 'react'
import { GAMES } from '../games'
import { useApp } from '../context/AppContext'
import { fmtDuration } from '../lib/format'

const KINDS = [
  ['all', 'All'],
  ['game', 'Games'],
  ['utility', 'Utilities'],
]

function GameCard({ game, playtime, best }) {
  return (
    <a className="card" href={`#/play/${game.id}`} style={{ '--accent': game.color }}>
      <div className="tile" aria-hidden="true">{game.glyph}</div>
      <div className="card-body">
        <h3>{game.title}</h3>
        <p>{game.blurb}</p>
        <div className="card-meta">
          {game.tags.map((t) => <span key={t} className="tag">{t}</span>)}
        </div>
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
  const [tag, setTag] = useState('')

  const tags = useMemo(() => [...new Set(GAMES.flatMap((g) => g.tags))].sort(), [])
  const list = GAMES.filter((g) => {
    if (kind !== 'all' && g.kind !== kind) return false
    if (tag && !g.tags.includes(tag)) return false
    const needle = q.trim().toLowerCase()
    return !needle || `${g.title} ${g.blurb} ${g.tags.join(' ')}`.toLowerCase().includes(needle)
  })

  const recent = [...GAMES]
    .filter((g) => progress.playtime[g.id])
    .sort((a, b) => progress.playtime[b.id] - progress.playtime[a.id])[0]
  const launch = recent || GAMES[0]

  return (
    <>
      <section className="hero">
        <div className="hero-floor" aria-hidden="true" />
        <div className="hero-copy">
          <h1>Pick one. It is running in a second.</h1>
          <p>Browser games and everyday tools with nothing to install. Play as a guest, sign in whenever you want to keep it all.</p>
          <div className="row">
            <a className="btn primary big" href={`#/play/${launch.id}`}>
              {recent ? `Continue ${launch.title}` : `Launch ${launch.title}`}
            </a>
            <a className="btn big" href="#/leaderboards">See the leaderboards</a>
          </div>
        </div>
      </section>

      <section aria-label="Browse">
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
        <div className="chips">
          {tags.map((t) => (
            <button key={t} className={`chip ${tag === t ? 'on' : ''}`} onClick={() => setTag(tag === t ? '' : t)} aria-pressed={tag === t}>
              {t}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <div className="panel empty">
            <h2>Nothing matches</h2>
            <p>Try a different word or clear the filters.</p>
            <button className="btn" onClick={() => { setQ(''); setKind('all'); setTag('') }}>Clear filters</button>
          </div>
        ) : (
          <div className="cards">
            {list.map((g) => (
              <GameCard key={g.id} game={g} playtime={progress.playtime[g.id] || 0} best={progress.best[g.id] || 0} />
            ))}
          </div>
        )}
      </section>
    </>
  )
}
