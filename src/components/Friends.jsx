import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { inviteLink, MODES, useInvites } from '../context/InviteContext'
import { firebaseReady } from '../firebase'
import {
  acceptRequest,
  lookupPlayer,
  removeFriendship,
  sendFriendRequest,
  sendMessage,
  subscribeFriendships,
  subscribeMessages,
} from '../services/db'
import { cloudMessage } from '../lib/errors'
import { fmtDuration, timeOf } from '../lib/format'

function InviteButtons({ friendship, me }) {
  const { invite } = useInvites()
  const [busy, setBusy] = useState('')
  const [note, setNote] = useState(null) // { kind, text, link? }

  const send = async (mode) => {
    setBusy(mode)
    setNote(null)
    try {
      const room = await invite(me, friendship, mode)
      setNote({ kind: 'ok', text: `${MODES[mode]} invite sent. Room ${room}.`, link: inviteLink({ room, mode }, 'host') })
    } catch (err) {
      setNote({ kind: 'bad', text: cloudMessage(err) })
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="invite-actions">
      <span className="hint">Astra Strike</span>
      <button className="btn small" disabled={!!busy} onClick={() => send('duel')}>Invite to Duel</button>
      <button className="btn small" disabled={!!busy} onClick={() => send('coop')}>Invite to Co-op</button>
      {note && (
        <span className={`hint ${note.kind}`} role="status">
          {note.text} {note.link && <a href={note.link}>Open room</a>}
        </span>
      )}
    </div>
  )
}

function Chat({ chatId, title, me, friendship }) {
  const [state, setState] = useState({ loading: true, error: '', msgs: [] })
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    setState({ loading: true, error: '', msgs: [] })
    return subscribeMessages(
      chatId,
      (msgs) => setState({ loading: false, error: '', msgs }),
      (e) => setState({ loading: false, error: cloudMessage(e), msgs: [] }),
    )
  }, [chatId])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [state.msgs.length])

  const submit = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    setSendError('')
    try {
      await sendMessage(chatId, me, body)
      setText('')
    } catch (err) {
      setSendError(cloudMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="chat">
      <div className="chat-head">
        <h2>{title}</h2>
        {friendship && <InviteButtons friendship={friendship} me={me} />}
      </div>
      <div className="chat-log" role="log" aria-live="polite">
        {state.loading ? (
          <p className="loading">Loading messages...</p>
        ) : state.error ? (
          <p className="hint bad" role="alert">{state.error}</p>
        ) : state.msgs.length === 0 ? (
          <p className="hint">No messages yet. Say hi.</p>
        ) : (
          state.msgs.map((m) => (
            <div key={m.id} className={`msg ${m.uid === me.uid ? 'mine' : ''}`}>
              <span className="who">{m.uid === me.uid ? 'You' : m.username} <time>{timeOf(m.createdAt)}</time></span>
              <p>{m.text}</p>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form className="chat-form" onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Write a message" aria-label="Message" />
        <button className="btn primary" disabled={sending || !text.trim()}>Send</button>
      </form>
      {sendError && <p className="hint bad" role="alert">{sendError}</p>}
    </div>
  )
}

function Invites() {
  const { incoming, outgoing, isFresh, join, decline, dismiss, error } = useInvites()
  const [err, setErr] = useState('')
  const run = async (fn) => {
    setErr('')
    try { await fn() } catch (e) { setErr(cloudMessage(e)) }
  }
  if (incoming.length === 0 && outgoing.length === 0 && !error) return null

  return (
    <div>
      <h3>Astra Strike invites</h3>
      {(error || err) && <p className="hint bad" role="alert">{error || err}</p>}
      <ul className="list">
        {incoming.map((i) => (
          <li key={i.id} className="invite-row">
            <span>{i.fromName}: {MODES[i.mode]} <code>{i.room}</code></span>
            <span className="row nowrap">
              <button className="btn small primary" onClick={() => run(() => join(i))}>Join</button>
              <button className="btn small ghost" onClick={() => run(() => decline(i))}>Decline</button>
            </span>
          </li>
        ))}
        {outgoing.map((i) => {
          const status = i.status === 'pending' && !isFresh(i) ? 'expired' : i.status
          return (
            <li key={i.id} className="invite-row">
              <span>To {i.toName}: {MODES[i.mode]} <code>{i.room}</code> <em className={`st ${status}`}>{status}</em></span>
              <span className="row nowrap">
                {(status === 'accepted' || status === 'pending') && <a className="btn small" href={inviteLink(i, 'host')}>Open</a>}
                <button className="btn small ghost" onClick={() => run(() => dismiss(i))} aria-label={`Remove invite to ${i.toName}`}>Clear</button>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function FriendsInner() {
  const { user, profile } = useApp()
  const me = { uid: user.uid, username: profile.username }
  const [state, setState] = useState({ loading: true, error: '', items: [] })
  const [name, setName] = useState('')
  const [found, setFound] = useState(null)
  const [formMsg, setFormMsg] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState({ id: 'global', title: 'Global lobby', friendship: null })

  useEffect(
    () =>
      subscribeFriendships(
        me.uid,
        (items) => setState({ loading: false, error: '', items }),
        (e) => setState({ loading: false, error: cloudMessage(e), items: [] }),
      ),
    [me.uid],
  )

  const other = (f) => (f.from === me.uid ? f.toName : f.fromName)
  const friends = state.items.filter((f) => f.status === 'accepted')
  const incoming = state.items.filter((f) => f.status === 'pending' && f.to === me.uid)
  const outgoing = state.items.filter((f) => f.status === 'pending' && f.from === me.uid)
  const lobby = { id: 'global', title: 'Global lobby', friendship: null }

  const relation = !found
    ? ''
    : found.uid === me.uid
      ? 'self'
      : (() => {
          const f = state.items.find((x) => x.members?.includes(found.uid))
          return f ? (f.status === 'accepted' ? 'friends' : 'pending') : 'none'
        })()

  const look = async (e) => {
    e.preventDefault()
    setBusy(true)
    setFound(null)
    setFormMsg({ kind: '', text: '' })
    try {
      setFound(await lookupPlayer(name))
    } catch (err) {
      setFormMsg({ kind: 'bad', text: cloudMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const request = async () => {
    setBusy(true)
    setFormMsg({ kind: '', text: '' })
    try {
      await sendFriendRequest(me, found.username)
      setFormMsg({ kind: 'ok', text: `Request sent to ${found.username}.` })
      setFound(null)
      setName('')
    } catch (err) {
      setFormMsg({ kind: 'bad', text: err.message ? cloudMessage(err) : 'Could not send the request.' })
    } finally {
      setBusy(false)
    }
  }

  const act = async (fn, id) => {
    try {
      await fn(id)
      if (active.id === id) setActive(lobby)
    } catch (err) {
      setState((s) => ({ ...s, error: cloudMessage(err) }))
    }
  }

  return (
    <section>
      <h1 className="page-title">Friends and Chat</h1>
      <div className="split">
        <aside className="panel side">
          <form onSubmit={look} className="stack">
            <label className="field">
              Find a player by username
              <div className="row nowrap">
                <input value={name} onChange={(e) => { setName(e.target.value.replace(/\s/g, '')); setFound(null) }} maxLength={16} placeholder="Username" />
                <button className="btn" disabled={busy || !name}>Look up</button>
              </div>
            </label>
            {formMsg.text && <p className={`hint ${formMsg.kind}`} role="status">{formMsg.text}</p>}
            {found && (
              <div className="lookup-card" role="status">
                <div>
                  <b>{found.username}</b>
                  <span className="hint">{found.totalScore} pts, {fmtDuration(found.totalPlaytime)} played</span>
                </div>
                {relation === 'none' && <button type="button" className="btn small primary" disabled={busy} onClick={request}>Add friend</button>}
                {relation === 'friends' && <span className="badge">Friends</span>}
                {relation === 'pending' && <span className="badge">Request pending</span>}
                {relation === 'self' && <span className="badge">You</span>}
              </div>
            )}
          </form>

          <Invites />

          {state.loading ? (
            <p className="loading">Loading friends...</p>
          ) : state.error ? (
            <p className="hint bad" role="alert">{state.error}</p>
          ) : (
            <>
              {incoming.length > 0 && (
                <div>
                  <h3>Requests</h3>
                  <ul className="list">
                    {incoming.map((f) => (
                      <li key={f.id}>
                        <span>{other(f)}</span>
                        <span className="row nowrap">
                          <button className="btn small primary" onClick={() => act(acceptRequest, f.id)}>Accept</button>
                          <button className="btn small ghost" onClick={() => act(removeFriendship, f.id)}>Decline</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h3>Friends</h3>
                <ul className="list">
                  <li className={active.id === 'global' ? 'sel' : ''}>
                    <button className="link-row" onClick={() => setActive(lobby)}>Global lobby</button>
                  </li>
                  {friends.map((f) => (
                    <li key={f.id} className={active.id === f.id ? 'sel' : ''}>
                      <button className="link-row" onClick={() => setActive({ id: f.id, title: other(f), friendship: f })}>{other(f)}</button>
                      <button className="btn small ghost" onClick={() => act(removeFriendship, f.id)} aria-label={`Remove ${other(f)}`}>Remove</button>
                    </li>
                  ))}
                </ul>
                {friends.length === 0 && <p className="hint">No friends yet. Look up a username above to send a request.</p>}
              </div>
              {outgoing.length > 0 && (
                <div>
                  <h3>Waiting for a reply</h3>
                  <ul className="list">
                    {outgoing.map((f) => (
                      <li key={f.id}>
                        <span>{other(f)}</span>
                        <button className="btn small ghost" onClick={() => act(removeFriendship, f.id)}>Cancel</button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </aside>
        <Chat key={active.id} chatId={active.id} title={active.title} me={me} friendship={active.friendship} />
      </div>
    </section>
  )
}

export default function Friends() {
  const { user, profile, openAuth } = useApp()
  if (!firebaseReady) {
    return (
      <div className="panel empty">
        <h2>Friends and chat are not configured</h2>
        <p>Add the Firebase environment variables and rebuild to turn these on.</p>
      </div>
    )
  }
  if (!user || !profile) {
    return (
      <div className="panel empty">
        <h2>Sign in to add friends</h2>
        <p>Friends, requests, chat and Astra Strike invites are tied to your account.</p>
        <button className="btn primary" onClick={() => openAuth('signin')}>Sign in</button>
      </div>
    )
  }
  return <FriendsInner />
}
