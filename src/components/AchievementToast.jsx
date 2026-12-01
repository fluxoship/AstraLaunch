import { useEffect } from 'react'
import { useAchievements } from '../context/AchievementsContext'
import { AchIcon } from './NavIcons'

export default function AchievementToast() {
  const { toast, dismissToast } = useAchievements()

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => dismissToast(toast.key), 5200)
    return () => clearTimeout(t)
  }, [toast, dismissToast])

  if (!toast) return null
  return (
    <div className="ach-toast-wrap">
      <div className="ach-toast" role="status" aria-live="polite" key={toast.key}>
        <span className="ach-toast-ico"><AchIcon name={toast.icon} /></span>
        <span className="ach-toast-text">
          <small>Achievement unlocked</small>
          <b>{toast.title}</b>
          <span>{toast.desc}</span>
        </span>
        <button type="button" className="ach-toast-x" onClick={() => dismissToast(toast.key)} aria-label="Dismiss">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  )
}
