import { useEffect, useMemo, useState } from 'react'
import { ConfigBanner, SyncBanner } from './components/Banners'
import Header from './components/Header'
import Sidebar from './components/Sidebar'
import Hub from './components/Hub'
import { getGame } from './games'
import GameShell from './components/GameShell'
import GameDetails from './components/GameDetails'
import Leaderboards from './components/Leaderboards'
import Friends from './components/Friends'
import Profile from './components/Profile'
import Feedback from './components/Feedback'
import Settings from './components/Settings'
import InviteToast from './components/InviteToast'
import ErrorBoundary from './components/ErrorBoundary'
import { AuthModal, UsernameModal } from './components/AuthModal'
import { InviteProvider } from './context/InviteContext'

const ROOM_RE = /^[A-HJ-NP-Z2-9]{5}$/

// Hash routing keeps deep links working on Cloudflare Pages with no redirect rules.
// Supports a query string after the path, e.g. #/play/zyr-strike?room=K7P2Q&mode=duel&role=guest
function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash || '#/')
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash || '#/')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return useMemo(() => {
    const [path, qs = ''] = hash.replace(/^#\/?/, '').split('?')
    const q = new URLSearchParams(qs)
    const code = (q.get('room') || '').toUpperCase()
    const room = ROOM_RE.test(code)
      ? { code, mode: q.get('mode') === 'coop' ? 'coop' : 'duel', role: q.get('role') === 'host' ? 'host' : 'guest' }
      : null
    return { segs: path.split('/').filter(Boolean), room }
  }, [hash])
}

// External games (Minecraft) have no in-app player: send old /play links to the launcher.
function Redirect({ to }) {
  useEffect(() => { window.location.replace(to) }, [to])
  return null
}

export default function App() {
  const { segs, room } = useRoute()
  const [seg0 = 'hub', seg1 = ''] = segs

  let page
  if (seg0 === 'game') page = <GameDetails key={seg1} id={seg1} />
  else if (seg0 === 'play') page = getGame(seg1)?.external
    ? <Redirect to={`#/game/${seg1}`} />
    : <GameShell key={seg1} id={seg1} room={seg1 === 'zyr-strike' ? room : null} />
  else if (seg0 === 'leaderboards') page = <Leaderboards />
  else if (seg0 === 'friends') page = <Friends />
  else if (seg0 === 'profile') page = <Profile />
  else if (seg0 === 'feedback') page = <Feedback />
  else if (seg0 === 'settings') page = <Settings />
  else page = <Hub />

  return (
    <InviteProvider>
      <button type="button" className="skip" onClick={() => document.getElementById('main')?.focus()}>Skip to content</button>
      <div className="app">
        <Sidebar route={seg0} />
        <div className="app-main">
          <ConfigBanner />
          <Header />
          <SyncBanner />
          <main className="page" id="main" tabIndex={-1}>
            <ErrorBoundary key={`${seg0}/${seg1}`}>{page}</ErrorBoundary>
          </main>
          <footer className="footer">
            <span>ZyrLaunch</span>
            <span>Guest progress is kept on this device until you sign in.</span>
          </footer>
        </div>
      </div>
      <InviteToast />
      <AuthModal />
      <UsernameModal />
    </InviteProvider>
  )
}
