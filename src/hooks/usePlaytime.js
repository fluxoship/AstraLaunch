import { useEffect } from 'react'

// Counts time only while the tab is visible and commits it in chunks.
// onTick(ms) updates the on-screen session timer; addPlaytime(gameId, ms) records it.
export function usePlaytime(gameId, addPlaytime, onTick) {
  useEffect(() => {
    if (!gameId) return undefined
    let last = Date.now()
    let pending = 0

    const step = () => {
      const now = Date.now()
      const dt = Math.min(now - last, 5000) // ignore long gaps (sleep, throttling)
      last = now
      if (document.visibilityState === 'visible') {
        pending += dt
        onTick?.(dt)
      }
      if (pending >= 10000) {
        addPlaytime(gameId, pending)
        pending = 0
      }
    }

    const id = setInterval(step, 1000)
    return () => {
      clearInterval(id)
      step()
      if (pending > 0) addPlaytime(gameId, pending)
    }
  }, [gameId, addPlaytime, onTick])
}
