import { useEffect, useState } from 'react'
import { GAMES } from '../games'
import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import { fetchGameBoard, fetchOverallBoard } from '../services/db'
import { cloudMessage } from '../lib/errors'
import { fmtDuration } from '../lib/format'

const TABS = [{ id: 'overall', title: 'Overall' }, ...GAMES.filter((g) => g.scored)]

function LocalBests() {
  const { progress, displayName } = useApp()
  const rows = GAMES.filter((g) => g.scored && progress.best[g.id])
  return (
    <div className="panel">
      <h2>Your personal bests</h2>
      {rows.length === 0 ? (
        <p className="hint">Finish a round of any game and your best score appears here.</p>
      ) : (
        <table className="table">
          <thead><tr><th>Game</th><th>{displayName}</th></tr></thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id}><td>{g.title}</td><td>{progress.best[g.id]}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default function Leaderboards() {
  const { cloud, user, openAuth } = useApp()
  const [tab, setTab] = useState('overall')
  const [state, setState] = useState({ loading: true, error: '', rows: [] })
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!cloud) return undefined
    let off = false
    setState({ loading: true, error: '', rows: [] })
    const load = tab === 'overall' ? fetchOverallBoard() : fetchGameBoard(tab)
    load
      .then((rows) => !off && setState({ loading: false, error: '', rows }))
      .catch((e) => !off && setState({ loading: false, error: cloudMessage(e), rows: [] }))
    return () => { off = true }
  }, [tab, cloud, nonce])

  if (!firebaseReady || !cloud) {
    return (
      <>
        <div className="panel empty">
          <h2>Global leaderboards need an account</h2>
          <p>
            {firebaseReady
              ? 'Sign in to compare scores with other players. Your local bests are listed below.'
              : 'Cloud features are not configured in this build. Your local bests are listed below.'}
          </p>
          {firebaseReady && !user && <button className="btn primary" onClick={() => openAuth('signup')}>Create account</button>}
        </div>
        <LocalBests />
      </>
    )
  }

  const game = GAMES.find((g) => g.id === tab)

  return (
    <section>
      <h1 className="page-title">Leaderboards</h1>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.title}
          </button>
        ))}
        <button className="btn small ghost tabs-refresh" onClick={() => setNonce((n) => n + 1)} disabled={state.loading}>Refresh</button>
      </div>

      <div className="panel">
        {state.loading ? (
          <p className="loading" role="status">Loading rankings...</p>
        ) : state.error ? (
          <p className="hint bad" role="alert">{state.error}</p>
        ) : state.rows.length === 0 ? (
          <div className="empty">
            <h2>No scores yet</h2>
            <p>Be the first on the board.</p>
            {game && <a className="btn primary" href={`#/play/${game.id}`}>Play {game.title}</a>}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player</th>
                <th>{tab === 'overall' ? 'Total score' : 'Best score'}</th>
                {tab === 'overall' && <th>Time played</th>}
              </tr>
            </thead>
            <tbody>
              {state.rows.map((r, i) => {
                const mine = (r.uid || r.id) === user?.uid
                return (
                  <tr key={r.id} className={mine ? 'me' : ''}>
                    <td className={`rank ${i < 3 ? `top r${i + 1}` : ''}`}>{i + 1}</td>
                    <td>{r.username || 'Player'}{mine ? ' (you)' : ''}</td>
                    <td>{tab === 'overall' ? r.totalScore || 0 : r.score}</td>
                    {tab === 'overall' && <td>{fmtDuration(r.totalPlaytime || 0)}</td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      <p className="hint">Overall adds up your best score in every game. Scores are submitted from the browser, so treat the boards as friendly competition.</p>
    </section>
  )
}
