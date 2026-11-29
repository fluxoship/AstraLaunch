import { useEffect, useState } from 'react'
import { ConfigBanner, SyncBanner } from './components/Banners'
import Header from './components/Header'
import Hub from './components/Hub'
import { getGame } from './games'
import GameShell from './components/GameShell'
import GameDetails from './components/GameDetails'
import Leaderboards from './components/Leaderboards'
import Friends from './components/Friends'
import Profile from './components/Profile'
import ErrorBoundary from './components/ErrorBoundary'
import { AuthModal, UsernameModal } from './components/AuthModal'

// Hash routing keeps deep links working on Cloudflare Pages with no redirect rules.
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
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean)
}

// External games (Minecraft) have no in-app player: send old /play links to the launcher.
function Redirect({ to }) {
  useEffect(() => { window.location.replace(to) }, [to])
  return null
}

export default function App() {
  const [seg0 = 'hub', seg1 = ''] = useRoute()

  let page
  if (seg0 === 'game') page = <GameDetails key={seg1} id={seg1} />
  else if (seg0 === 'play') page = getGame(seg1)?.external
    ? <Redirect to={`#/game/${seg1}`} />
    : <GameShell key={seg1} id={seg1} />
  else if (seg0 === 'leaderboards') page = <Leaderboards />
  else if (seg0 === 'friends') page = <Friends />
  else if (seg0 === 'profile') page = <Profile />
  else page = <Hub />

  return (
    <>
      <ConfigBanner />
      <Header route={seg0} />
      <SyncBanner />
      <main className="page">
        <ErrorBoundary key={`${seg0}/${seg1}`}>{page}</ErrorBoundary>
      </main>
      <footer className="footer">
        <span>ZyrLaunch</span>
        <span>Guest progress is kept on this device until you sign in.</span>
      </footer>
      <AuthModal />
      <UsernameModal />
    </>
  )
}
