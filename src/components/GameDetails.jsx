import { getGame } from '../games'
import { useApp } from '../context/AppContext'
import { fmtDuration } from '../lib/format'
import { navigate } from '../lib/router'
import { GameBanner } from './GameArt'
import MinecraftLauncher from './MinecraftLauncher'

function go(e, to) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
  e.preventDefault()
  navigate(to)
}

export default function GameDetails({ id }) {
  const game = getGame(id)
  const { progress, cloud } = useApp()

  if (!game) {
    return (
      <div className="panel empty">
        <h2>That game does not exist</h2>
        <p>The link may be old. Pick something from the hub.</p>
        <a className="btn primary" href="/hub" onClick={(e) => go(e, '/hub')}>Back to Hub</a>
      </div>
    )
  }

  const save = progress.saves[id]
  const saveText = save
    ? `${cloud ? 'Cloud' : 'Local'} save, ${new Date(save.at).toLocaleDateString()}`
    : 'No save yet'

  return (
    <section className="details">
      <GameBanner game={game} />

      <div className="details-head">
        <div>
          <span className={`badge ${game.pvp ? 'pvp' : ''}`}>{game.category}</span>
          <h1>{game.title}</h1>
          <p className="lede">{game.description}</p>
        </div>
        <div className="details-cta">
          {!game.external && (
            <a
              className="btn launch"
              href={`/play/${id}`}
              onClick={(e) => go(e, `/play/${id}`)}
            >
              Launch Game
            </a>
          )}
          <a
            className="btn"
            href="/hub"
            onClick={(e) => go(e, '/hub')}
          >
            Back to Hub
          </a>
        </div>
      </div>

      {game.external && <MinecraftLauncher />}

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
          <h2>{game.external ? 'About this launcher' : 'Your stats'}</h2>
          {game.external ? (
            <p className="hint">
              Minecraft runs in a separate tab, so AstraLaunch does not track playtime or scores for it.
              Worlds are stored by the browser, not by your AstraLaunch account.
            </p>
          ) : (
            <div className="stat-grid one">
              <div><small>Best score</small><b>{game.scored ? progress.best[id] || 0 : 'n/a'}</b></div>
              <div><small>Total playtime</small><b>{fmtDuration(progress.playtime[id] || 0)}</b></div>
              <div><small>Save</small><b className="small-b">{saveText}</b></div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
