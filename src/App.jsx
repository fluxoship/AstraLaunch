import { useEffect } from 'react'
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
import Achievements from './components/Achievements'
import Updates from './components/Updates'
import NotFound from './components/NotFound'
import Starfield from './components/Starfield'
import AchievementToast from './components/AchievementToast'
import InviteToast from './components/InviteToast'
import ErrorBoundary from './components/ErrorBoundary'
import { AuthModal, UsernameModal } from './components/AuthModal'
import { InviteProvider } from './context/InviteContext'
import { navigate, useRoute } from './lib/router'

// External games (Minecraft) have no in-app player: send old /play links to the launcher.
function Redirect({ to }) {
  useEffect(() => { navigate(to, { replace: true }) }, [to])
  return null
}

function resolve(segs, room) {
  const [seg0 = 'hub', seg1 = ''] = segs
  switch (seg0) {
    case 'hub':
      return <Hub />
    case 'game':
      return getGame(seg1) ? <GameDetails key={seg1} id={seg1} /> : <NotFound />
    case 'play': {
      const game = getGame(seg1)
      if (!game) return <NotFound />
      if (game.external) return <Redirect to={`/game/${seg1}`} />
      return <GameShell key={seg1} id={seg1} room={seg1 === 'astra-strike' ? room : null} />
    }
    case 'leaderboards': return <Leaderboards />
    case 'friends': return <Friends />
    case 'profile': return <Profile />
    case 'feedback': return <Feedback />
    case 'settings': return <Settings />
    case 'achievements': return <Achievements />
    case 'updates': return <Updates />
    default: return <NotFound />
  }
}

export default function App() {
  const { segs, room } = useRoute()
  const seg0 = segs[0] || 'hub'
  const page = resolve(segs, room)

  return (
    <InviteProvider>
      <Starfield />
      <button type="button" className="skip" onClick={() => document.getElementById('main')?.focus()}>Skip to content</button>
      <div className="app">
        <Sidebar route={seg0} />
        <div className="app-main">
          <ConfigBanner />
          <Header />
          <SyncBanner />
          <main className="page" id="main" tabIndex={-1}>
            <ErrorBoundary key={segs.join('/')}>{page}</ErrorBoundary>
          </main>
          <footer className="footer">
            <span>AstraLaunch</span>
            <span>Guest progress is kept on this device until you sign in.</span>
          </footer>
        </div>
      </div>
      <AchievementToast />
      <InviteToast />
      <AuthModal />
      <UsernameModal />
    </InviteProvider>
  )
}
