import { read, write } from './storage'

export const MC_VERSIONS = [
  { id: 'classic-0.30', label: 'Classic 0.30', tag: 'Creative', blurb: 'Instant block breaking, flight (double-tap Space), flat bright textures. No sprint.' },
  { id: 'alpha-1.1.2', label: 'Alpha 1.1.2', tag: 'Survival', blurb: 'Neon-green grass and a dense green fog. Timed block breaking. No sprint.' },
  { id: 'beta-1.7.3', label: 'Beta 1.7.3', tag: 'Survival', blurb: 'The classic palette and look. Timed block breaking, no sprinting.' },
  { id: 'release-1.8.9', label: 'Release 1.8.9', tag: 'PvP', blurb: 'Sprint, a sword with block-hit, and training bots to fight.' },
  { id: 'release-1.21', label: 'Release 1.21', tag: 'Modern', blurb: 'Expanded block palette, day and night lighting, sprint and PvP bots.' },
]

export const DEFAULT_MC = 'release-1.21'

export function getMcVersion() {
  const v = read('mcVersion', DEFAULT_MC)
  return MC_VERSIONS.some((x) => x.id === v) ? v : DEFAULT_MC
}

export const setMcVersion = (v) => write('mcVersion', v)
