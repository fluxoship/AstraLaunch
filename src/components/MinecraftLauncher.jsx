import { useState } from 'react'
import { useAchievements } from '../context/AchievementsContext'
import { MC_CLIENTS, getClient, getSavedClientId, saveClientId } from '../lib/mcClients'

const HOST_STEPS = [
  'Launch any version below and open or create a singleplayer world.',
  'Press Esc to open the pause menu and choose Open to LAN (the Invite or Share option on your build).',
  'Start the shared world. The game connects to a relay and shows a 5-character join code.',
  'Send that code to your friend. Keep your world open until they are in.',
]

const JOIN_STEPS = [
  'Launch the same version your host is running. Versions cannot join each other.',
  'Open Multiplayer, then choose Join Shared World (listed under Direct Connect on some builds).',
  'Type the 5-character join code and press Join. If it fails, check the code and ask the host to confirm the relay.',
]

export default function MinecraftLauncher() {
  const [id, setId] = useState(getSavedClientId)
  const client = getClient(id)
  const { markPlayed } = useAchievements()

  const pick = (next) => {
    setId(next)
    saveClientId(next)
  }

  return (
    <>
      <div className="panel">
        <h2>Choose a version</h2>
        <p className="hint">Launch opens the game in a new tab. Your choice is remembered on this device.</p>

        <div className="versions" role="radiogroup" aria-label="Minecraft version">
          {MC_CLIENTS.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={id === c.id}
              className={`ver ${id === c.id ? 'on' : ''}`}
              onClick={() => pick(c.id)}
            >
              <span className="ver-name">{c.label}</span>
              <span className="ver-tag">{c.tag}</span>
              <span className="ver-blurb">{c.blurb}</span>
            </button>
          ))}
        </div>

        <div className="mc-launch-row">
          <a
            className="btn launch"
            href={client.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => markPlayed('minecraft')}
          >
            Launch {client.label}
          </a>
          <span className="hint">Allow pop-ups for this site if your browser blocks the new tab.</span>
        </div>
      </div>

      <div className="panel">
        <h2>Shared Worlds and LAN</h2>
        <p className="hint">
          Play with friends without a server. The world runs in the host's browser and friends connect to it
          directly over WebRTC. A relay only introduces the two browsers using the join code.
        </p>

        <div className="lan-grid">
          <div>
            <h3>Host a world</h3>
            <ol className="steps">
              {HOST_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </div>
          <div>
            <h3>Join a friend</h3>
            <ol className="steps">
              {JOIN_STEPS.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </div>
        </div>

        <ul className="notes">
          <li>Host and guests must be on the same version. Menu wording varies slightly between builds.</li>
          <li>Both sides need an internet connection for the relay handshake, including on the same Wi-Fi.</li>
          <li>Strict school or work networks can block WebRTC. If the code never connects, try another network or a phone hotspot.</li>
          <li>Worlds are saved in your browser for the site that hosts the build. The 26.2 build is on a different site from 1.8.8 and 1.12.2, so worlds are not shared between them. Clearing site data deletes them.</li>
        </ul>
      </div>
    </>
  )
}
