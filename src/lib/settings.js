import { useSyncExternalStore } from 'react'
import { read, write } from './storage'

// Device-level UI preferences (not synced to the cloud). A tiny external store so the
// sidebar and the Settings page stay in step without another context provider.
export const DEFAULT_SETTINGS = {
  sidebarCollapsed: false,
  cardSize: 'm', // 's' | 'm' | 'l'
  showCardStats: false,
  glow: true,
}

const clean = (raw) => {
  const r = raw && typeof raw === 'object' ? raw : {}
  return {
    sidebarCollapsed: typeof r.sidebarCollapsed === 'boolean' ? r.sidebarCollapsed : DEFAULT_SETTINGS.sidebarCollapsed,
    cardSize: ['s', 'm', 'l'].includes(r.cardSize) ? r.cardSize : DEFAULT_SETTINGS.cardSize,
    showCardStats: typeof r.showCardStats === 'boolean' ? r.showCardStats : DEFAULT_SETTINGS.showCardStats,
    glow: typeof r.glow === 'boolean' ? r.glow : DEFAULT_SETTINGS.glow,
  }
}

let state = clean(read('settings', null))
const listeners = new Set()

function apply() {
  const el = document.documentElement
  el.dataset.glow = state.glow ? 'on' : 'off'
  el.dataset.cards = state.cardSize
}
apply()

function commit(next) {
  state = next
  write('settings', state)
  apply()
  listeners.forEach((l) => l())
}

export const setSetting = (key, value) => commit(clean({ ...state, [key]: value }))
export const resetSettings = () => commit({ ...DEFAULT_SETTINGS })

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
export const useSettings = () => useSyncExternalStore(subscribe, () => state)
