import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import {
  acceptRequest,
  removeFriendship,
  sendFriendRequest,
  sendMessage,
  subscribeFriendships,
  subscribeMessages,
} from '../services/db'
import { cloudMessage } from '../lib/errors'
import { timeOf } from '../lib/format'

function Chat({ chatId, title, me }) {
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
      <div className="chat-head"><h2>{title}</h2></div>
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

function FriendsInner() {
  const { user, profile } = useApp()
  const me = { uid: user.uid, username: profile.username }
  const [state, setState] = useState({ loading: true, error: '', items: [] })
  const [name, setName] = useState('')
  const [formMsg, setFormMsg] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState({ id: 'global', title: 'Global lobby' })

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

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    setFormMsg({ kind: '', text: '' })
    try {
      await sendFriendRequest(me, name)
      setFormMsg({ kind: 'ok', text: `Request sent to ${name.trim()}.` })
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
      if (active.id === id) setActive({ id: 'global', title: 'Global lobby' })
    } catch (err) {
      setState((s) => ({ ...s, error: cloudMessage(err) }))
    }
  }

  return (
    <section>
      <h1 className="page-title">Friends and chat</h1>
      <div className="split">
        <aside className="panel side">
          <form onSubmit={add} className="stack">
            <label className="field">
              Add a friend by username
              <div className="row nowrap">
                <input value={name} onChange={(e) => setName(e.target.value.replace(/\s/g, ''))} maxLength={16} placeholder="Username" />
                <button className="btn primary" disabled={busy || !name}>Add</button>
              </div>
            </label>
            {formMsg.text && <p className={`hint ${formMsg.kind}`} role="status">{formMsg.text}</p>}
          </form>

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
                    <button className="link-row" onClick={() => setActive({ id: 'global', title: 'Global lobby' })}>Global lobby</button>
                  </li>
                  {friends.map((f) => (
                    <li key={f.id} className={active.id === f.id ? 'sel' : ''}>
                      <button className="link-row" onClick={() => setActive({ id: f.id, title: other(f) })}>{other(f)}</button>
                      <button className="btn small ghost" onClick={() => act(removeFriendship, f.id)} aria-label={`Remove ${other(f)}`}>Remove</button>
                    </li>
                  ))}
                </ul>
                {friends.length === 0 && <p className="hint">No friends yet. Send a request with a username above.</p>}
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
        <Chat key={active.id} chatId={active.id} title={active.title} me={me} />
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
        <p>Friends, requests and chat are tied to your account.</p>
        <button className="btn primary" onClick={() => openAuth('signin')}>Sign in</button>
      </div>
    )
  }
  return <FriendsInner />
}
