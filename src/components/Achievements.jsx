import { useState } from 'react'
import { useAchievements } from '../context/AchievementsContext'
import { fmtDuration } from '../lib/format'
import { AchIcon } from './NavIcons'

const FILTERS = [['all', 'All'], ['unlocked', 'Unlocked'], ['locked', 'Locked']]

function Card({ a }) {
  const isTime = a.unit === 'time'
  const progress = isTime ? `${fmtDuration(a.raw || 0)} of ${fmtDuration(a.target)}` : `${Math.min(a.raw ?? 0, a.target).toLocaleString()} / ${a.target.toLocaleString()}`
  return (
    <li className={`ach ${a.unlocked ? 'on' : 'off'}`}>
      <span className="ach-ico"><AchIcon name={a.unlocked ? a.icon : 'lock'} /></span>
      <div className="ach-body">
        <h3>{a.title}</h3>
        <p>{a.desc}</p>
        <div
          className="bar"
          role="progressbar"
          aria-label={`${a.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={a.unlocked ? 100 : a.pct}
        >
          <span style={{ transform: `scaleX(${(a.unlocked ? 100 : a.pct) / 100})` }} />
        </div>
        <small>{a.unlocked ? `Unlocked ${new Date(a.at).toLocaleDateString()}` : a.known ? progress : 'Sign in to track this'}</small>
      </div>
    </li>
  )
}

export default function Achievements() {
  const { items, total, unlockedCount } = useAchievements()
  const [filter, setFilter] = useState('all')
  const rows = items.filter((a) => (filter === 'all' ? true : filter === 'unlocked' ? a.unlocked : !a.unlocked))
  const pct = Math.round((unlockedCount / total) * 100)

  return (
    <section aria-label="Achievements">
      <div className="lib-head">
        <h1 className="page-title">Achievements</h1>
        <span className="pill cyan">{unlockedCount}/{total} unlocked</span>
      </div>
      <div className="panel float ach-summary">
        <div className="row between">
          <span className="hint">{unlockedCount === total ? 'Every achievement unlocked.' : `${total - unlockedCount} left to unlock.`}</span>
          <b>{pct}%</b>
        </div>
        <div className="bar big" role="progressbar" aria-label="Overall achievement progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={{ transform: `scaleX(${pct / 100})` }} />
        </div>
      </div>
      <div className="lib-bar">
        <div className="seg" role="group" aria-label="Filter achievements">
          {FILTERS.map(([id, label]) => (
            <button key={id} className={filter === id ? 'active' : ''} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="panel empty"><h2>Nothing here yet</h2><p>Play a game to start unlocking.</p></div>
      ) : (
        <ul className="ach-grid">{rows.map((a) => <Card key={a.id} a={a} />)}</ul>
      )}
    </section>
  )
}
