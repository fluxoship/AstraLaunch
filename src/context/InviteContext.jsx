import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useApp } from './AppContext'
import { navigate } from '../lib/router'
import { cloudMessage } from '../lib/errors'
import { removeInvite, respondInvite, sendInvite, subscribeInvites } from '../services/db'

export const MODES = { duel: 'Duel', coop: 'Co-op' }
export const INVITE_TTL = 15 * 60 * 1000 // pending invites stop being joinable after 15 minutes

// role: 'host' for the sender, 'guest' for the player who accepted.
export const inviteLink = (inv, role) =>
  `/play/${inv.game || 'astra-strike'}?room=${inv.room}&mode=${inv.mode}&role=${role}`

const ms = (ts) => (ts?.toMillis ? ts.toMillis() : typeof ts === 'number' ? ts : Date.now())

const Ctx = createContext(null)
export const useInvites = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useInvites must be used inside <InviteProvider>')
  return v
}

export function InviteProvider({ children }) {
  const { user, cloud } = useApp()
  const uid = user?.uid
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!cloud || !uid) {
      setItems([])
      setError('')
      return undefined
    }
    return subscribeInvites(
      uid,
      (rows) => { setItems(rows); setError('') },
      (e) => setError(cloudMessage(e)),
    )
  }, [cloud, uid])

  useEffect(() => {
    if (!cloud) return undefined
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [cloud])

  const fresh = useCallback((i) => now - ms(i.createdAt) < INVITE_TTL, [now])

  const incoming = useMemo(
    () => items.filter((i) => i.to === uid && i.status === 'pending' && fresh(i)).sort((a, b) => ms(b.createdAt) - ms(a.createdAt)),
    [items, uid, fresh],
  )
  const outgoing = useMemo(
    () => items.filter((i) => i.from === uid).sort((a, b) => ms(b.createdAt) - ms(a.createdAt)).slice(0, 5),
    [items, uid],
  )

  const value = useMemo(
    () => ({
      incoming,
      outgoing,
      error,
      isFresh: fresh,
      invite: (me, friendship, mode) => sendInvite(me, friendship, mode),
      join: async (inv) => {
        await respondInvite(inv.id, 'accepted')
        navigate(inviteLink(inv, 'guest'))
      },
      decline: (inv) => respondInvite(inv.id, 'declined'),
      dismiss: (inv) => removeInvite(inv.id),
    }),
    [incoming, outgoing, error, fresh],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
