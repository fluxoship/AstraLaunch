import { useState } from 'react'
import { getGame } from '../games'
import { useApp } from '../context/AppContext'
import { fmtDuration } from '../lib/format'
import { getMcVersion, setMcVersion } from '../lib/mcVersions'
import { GameBanner } from './Icons'
import VersionChooser from './VersionChooser'

export default function GameDetails({ id }) {
  const game = getGame(id)
  const { progress, cloud } = useApp()
  const [version, setVersion] = useState(getMcVersion)

  if (!game) {
    return (
      <div className="panel empty">
        <h2>That game does not exist</h2>
        <p>The link may be old. Pick something from the hub.</p>
        <a className="btn primary" href="#/">Back to Hub</a>
      </div>
    )
  }

  const save = progress.saves[id]
  const saveText = save
    ? `${cloud ? 'Cloud' : 'Local'} save, ${new Date(save.at).toLocaleDateString()}`
    : 'No save yet'

  return (
    <section className="details">
      <GameBanner id={id} title={game.title} />

      <div className="details-head">
        <div>
          <span className={`badge ${game.pvp ? 'pvp' : ''}`}>{game.category}</span>
          <h1>{game.title}</h1>
          <p className="lede">{game.description}</p>
        </div>
        <div className="details-cta">
          <a className="btn launch" href={`#/play/${id}`}>{game.kind === 'game' ? 'Launch Game' : 'Launch'}</a>
          <a className="btn" href="#/">Back to Hub</a>
        </div>
      </div>

      {id === 'minecraft' && (
        <div className="panel">
          <h2>Choose a version</h2>
          <p className="hint">Each version changes the look and rules. You can switch again from the pause menu in game.</p>
          <VersionChooser value={version} onChange={(v) => { setVersion(v); setMcVersion(v) }} />
        </div>
      )}

      <div className="details-grid">
        <div className="panel">
          <h2>Controls</h2>
          <table className="table">
            <tbody>
              {game.controls.map(([keys, action]) => (
                <tr key={keys}>
                  <td><kbd>{keys}</kbd></td>
                  <td>{action}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {game.needsMouse && <p className="hint">Needs a mouse and keyboard.</p>}
        </div>

        <div className="panel">
          <h2>Your stats</h2>
          <div className="stat-grid one">
            <div><small>Best score</small><b>{game.scored ? progress.best[id] || 0 : 'n/a'}</b></div>
            <div><small>Total playtime</small><b>{fmtDuration(progress.playtime[id] || 0)}</b></div>
            <div><small>Save</small><b className="small-b">{saveText}</b></div>
          </div>
        </div>
      </div>
    </section>
  )
}
