import { useMemo, useState } from 'react'
import { GAMES } from '../games'
import { useApp } from '../context/AppContext'
import { fmtDuration } from '../lib/format'
import { GameIcon } from './Icons'

const KINDS = [
  ['all', 'All'],
  ['game', 'Games'],
]

function Cover({ game, playtime, best }) {
  return (
    <a className="cover" href={`#/game/${game.id}`} aria-label={`${game.title}, ${game.category}`}>
      <span className="cover-art"><GameIcon id={game.id} size={120} title={game.title} /></span>
      <span className="cover-meta">
        <span className="cover-title">{game.title}</span>
        <span className="cover-sub">{game.category}</span>
        {(playtime > 0 || best > 0) && (
          <span className="cover-stats">
            {playtime > 0 && <span>{fmtDuration(playtime)} played</span>}
            {best > 0 && <span>Best {best}</span>}
          </span>
        )}
      </span>
    </a>
  )
}

export default function Hub() {
  const { progress } = useApp()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [sort, setSort] = useState('featured')

  const needle = q.trim().toLowerCase()

  const list = useMemo(() => {
    let rows = GAMES.filter((g) => {
      if (kind !== 'all' && g.kind !== kind) return false
      return !needle || `${g.title} ${g.blurb} ${g.category} ${g.tags.join(' ')}`.toLowerCase().includes(needle)
    })
    if (sort === 'az') rows = [...rows].sort((a, b) => a.title.localeCompare(b.title))
    if (sort === 'played') rows = [...rows].sort((a, b) => (progress.playtime[b.id] || 0) - (progress.playtime[a.id] || 0))
    if (sort === 'best') rows = [...rows].sort((a, b) => (progress.best[b.id] || 0) - (progress.best[a.id] || 0))
    return rows
  }, [needle, kind, sort, progress])

  const clear = () => {
    setQ('')
    setKind('all')
  }

  return (
    <section aria-label="Game library">
      <div className="lib-bar">
        <input
          className="search"
          type="search"
          placeholder="Search your library"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search games"
        />
        <label className="lib-sort">
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort games">
            <option value="featured">Featured</option>
            <option value="az">Name A-Z</option>
            <option value="played">Most played</option>
            <option value="best">Best score</option>
          </select>
        </label>
        <div className="seg" role="group" aria-label="Filter by type">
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
          <button className="btn" onClick={clear}>Clear search</button>
        </div>
      ) : (
        <div className="library">
          {list.map((g) => (
            <Cover key={g.id} game={g} playtime={progress.playtime[g.id] || 0} best={progress.best[g.id] || 0} />
          ))}
        </div>
      )}
    </section>
  )
}
