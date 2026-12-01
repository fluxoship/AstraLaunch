import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { firebaseReady } from '../firebase'
import { submitFeedback } from '../services/db'
import { cloudMessage } from '../lib/errors'
import { read, write } from '../lib/storage'
import { useAchievements } from '../context/AchievementsContext'

const CATEGORIES = [
  ['bug', 'Bug'],
  ['idea', 'Idea'],
  ['other', 'Other'],
]
const MAX = 1000
const COOLDOWN = 30000

export default function Feedback() {
  const { user, profile } = useApp()
  const { recordFeedback } = useAchievements()
  const [category, setCategory] = useState('bug')
  const [message, setMessage] = useState('')
  const [state, setState] = useState({ kind: '', text: '' })
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const text = message.trim()
    if (text.length < 5) return setState({ kind: 'bad', text: 'Add a little more detail (at least 5 characters).' })
    const wait = COOLDOWN - (Date.now() - read('feedbackAt', 0))
    if (wait > 0) return setState({ kind: 'bad', text: `Please wait ${Math.ceil(wait / 1000)}s before sending another message.` })
    setBusy(true)
    setState({ kind: '', text: '' })
    try {
      await submitFeedback({ category, message: text, uid: user?.uid, username: profile?.username })
      write('feedbackAt', Date.now())
      recordFeedback()
      setMessage('')
      setState({ kind: 'ok', text: 'Thanks. Your feedback was sent.' })
    } catch (err) {
      setState({ kind: 'bad', text: cloudMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  if (!firebaseReady) {
    return (
      <section>
        <h1 className="page-title">Feedback</h1>
        <div className="panel empty">
          <h2>Feedback is not configured</h2>
          <p>Cloud features are off in this build, so there is nowhere to send messages yet.</p>
        </div>
      </section>
    )
  }

  return (
    <section>
      <h1 className="page-title">Feedback</h1>
      <form className="panel stack form-narrow" onSubmit={submit}>
        <p className="hint">Found a bug or have an idea for a game or feature? Tell us. {profile ? `Sent as ${profile.username}.` : 'You can send this as a guest.'}</p>
        <div className="seg" role="group" aria-label="Feedback type">
          {CATEGORIES.map(([id, label]) => (
            <button type="button" key={id} className={category === id ? 'active' : ''} aria-pressed={category === id} onClick={() => setCategory(id)}>
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          Message
          <textarea
            value={message}
            onChange={(e) => { setMessage(e.target.value.slice(0, MAX)); setState({ kind: '', text: '' }) }}
            rows={7}
            maxLength={MAX}
            placeholder={category === 'bug' ? 'What happened, which game, and what browser or device?' : 'What would make AstraLaunch better?'}
          />
          <span className="hint">{message.length} / {MAX}</span>
        </label>
        <div className="row">
          <button className="btn primary" disabled={busy || !message.trim()}>{busy ? 'Sending...' : 'Send feedback'}</button>
          {state.text && <span className={`hint ${state.kind}`} role="status">{state.text}</span>}
        </div>
      </form>
    </section>
  )
}
