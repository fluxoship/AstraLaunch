import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { inviteLink, MODES, useInvites } from '../context/InviteContext'
import { cloudMessage } from '../lib/errors'

// Floating prompts for Astra Strike invites, visible on any page while signed in.
export default function InviteToast() {
  const { cloud } = useApp()
  const { incoming, outgoing, isFresh, join, decline, dismiss } = useInvites()
  const [seen, setSeen] = useState(() => new Set())
  const [err, setErr] = useState('')

  if (!cloud) return null

  const accepted = outgoing.filter((i) => i.status === 'accepted' && isFresh(i) && !seen.has(i.id)).slice(0, 1)
  const pending = incoming.slice(0, 2)
  if (pending.length === 0 && accepted.length === 0) return null

  const run = async (fn) => {
    setErr('')
    try { await fn() } catch (e) { setErr(cloudMessage(e)) }
  }

  return (
    <div className="toasts" role="region" aria-label="Game invites" aria-live="polite">
      {pending.map((i) => (
        <div className="toast" key={i.id}>
          <p><b>{i.fromName}</b> invited you to a Astra Strike {MODES[i.mode] || 'match'}.</p>
          <p className="hint">Room <code>{i.room}</code></p>
          <div className="row nowrap">
            <button className="btn small primary" onClick={() => run(() => join(i))}>Join</button>
            <button className="btn small ghost" onClick={() => run(() => decline(i))}>Decline</button>
          </div>
        </div>
      ))}
      {accepted.map((i) => (
        <div className="toast" key={i.id}>
          <p><b>{i.toName}</b> accepted your {MODES[i.mode] || ''} invite.</p>
          <div className="row nowrap">
            <a className="btn small primary" href={inviteLink(i, 'host')} onClick={() => setSeen((s) => new Set(s).add(i.id))}>Open room</a>
            <button className="btn small ghost" onClick={() => { setSeen((s) => new Set(s).add(i.id)); run(() => dismiss(i)) }}>Dismiss</button>
          </div>
        </div>
      ))}
      {err && <p className="hint bad" role="alert">{err}</p>}
    </div>
  )
}
