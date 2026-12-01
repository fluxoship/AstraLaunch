import { useApp } from '../context/AppContext'
import { useAchievements } from '../context/AchievementsContext'
import { useInvites } from '../context/InviteContext'
import { firebaseReady } from '../firebase'
import { CURRENT_VERSION } from '../lib/changelog'
import { setSetting, useSettings } from '../lib/settings'
import { Logo } from './Brand'
import { Monogram, NavIcon } from './NavIcons'

const ITEMS = [
  { id: 'games', href: '/', label: 'Games', icon: 'games', routes: ['hub', 'game', 'play'] },
  { id: 'achievements', href: '/achievements', label: 'Achievements', icon: 'trophy', routes: ['achievements'] },
  { id: 'leaderboards', href: '/leaderboards', label: 'Leaderboard', icon: 'leaderboard', routes: ['leaderboards'] },
  { id: 'friends', href: '/friends', label: 'Friends & Chat', icon: 'chat', routes: ['friends'] },
  'divider',
  { id: 'updates', href: '/updates', label: 'Updates', icon: 'history', routes: ['updates'] },
  { id: 'feedback', href: '/feedback', label: 'Feedback', icon: 'help', routes: ['feedback'] },
]

function NavLink({ item, route, open, badge, pill }) {
  const active = item.routes.includes(route)
  return (
    <a
      className={`side-item ${active ? 'active' : ''}`}
      href={item.href}
      aria-label={pill ? `${item.label}, ${pill}` : item.label}
      aria-current={active ? 'page' : undefined}
      title={open ? undefined : pill ? `${item.label} (${pill})` : item.label}
    >
      <span className="side-ico"><NavIcon name={item.icon} /></span>
      <span className="side-label" aria-hidden="true">{item.label}</span>
      {pill && <span className="side-pill" aria-hidden="true">{pill}</span>}
      {badge > 0 && <span className="side-badge" aria-label={`${badge} new`}>{badge}</span>}
    </a>
  )
}

export default function Sidebar({ route }) {
  const open = !useSettings().sidebarCollapsed
  const { user, profile, displayName } = useApp()
  const { incoming } = useInvites()
  const { unlockedCount, total } = useAchievements()
  const signedIn = !!user && !!profile
  const initial = (displayName || 'G').slice(0, 1).toUpperCase()

  const pillFor = (id) => (id === 'achievements' ? `${unlockedCount}/${total}` : id === 'updates' ? CURRENT_VERSION : '')

  return (
    <aside className="sidebar" data-open={open} aria-label="Sidebar">
      <button
        type="button"
        className="side-brand"
        onClick={() => setSetting('sidebarCollapsed', open)}
        aria-expanded={open}
        aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
        title={open ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        <span className="side-ico"><Monogram size={30} /></span>
        <span className="side-label" aria-hidden="true"><Logo size={19} mark={false} /></span>
      </button>

      <nav className="side-nav" aria-label="Main">
        {ITEMS.map((it, i) =>
          it === 'divider' ? (
            <div key={`d${i}`} className="side-div" role="separator" />
          ) : (
            <NavLink key={it.id} item={it} route={route} open={open} badge={it.id === 'friends' ? incoming.length : 0} pill={pillFor(it.id)} />
          ),
        )}
      </nav>

      <div className="side-bottom">
        <NavLink item={{ id: 'settings', href: '/settings', label: 'Settings', icon: 'settings', routes: ['settings'] }} route={route} open={open} />
        <a
          className={`side-item ${route === 'profile' ? 'active' : ''}`}
          href="/profile"
          aria-label={`Profile, ${displayName}`}
          aria-current={route === 'profile' ? 'page' : undefined}
          title={open ? undefined : displayName}
        >
          <span className="side-ico"><span className={`avatar ${signedIn ? 'on' : ''}`}>{initial}</span></span>
          <span className="side-label side-user" aria-hidden="true">
            <b>{displayName}</b>
            <small>{signedIn ? 'Signed in' : firebaseReady ? 'Guest' : 'Local only'}</small>
          </span>
        </a>
      </div>
    </aside>
  )
}
