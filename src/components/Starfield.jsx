import { useEffect, useRef } from 'react'

// One shared background layer, mounted once in the root layout so it never resets when the
// route changes. Stars pop in, twinkle and fade out. Timing uses delta time, so the motion
// runs at the same pace on 60 Hz and 144 Hz screens.

const COUNT = 44
const rand = (a, b) => a + Math.random() * (b - a)

function makeStar(initial) {
  const life = rand(5, 11)
  return {
    x: Math.random(),
    y: Math.random(),
    r: Math.random() < 0.16 ? rand(1.4, 2.1) : rand(0.5, 1.2),
    age: initial ? Math.random() * life : 0,
    life,
    peak: rand(0.35, 0.9),
    tw: rand(1.2, 3),
    phase: Math.random() * 6.28,
    vx: rand(-0.0006, 0.0006), // fraction of the screen per second: very slow drift
    vy: rand(0.0003, 0.0012),
    warm: Math.random() < 0.2,
  }
}

export default function Starfield() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0
    let h = 0
    let dpr = 1
    let raf = 0
    let last = 0
    let clock = 0
    const stars = Array.from({ length: COUNT }, () => makeStar(true))

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (still) => {
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        const t = s.age / s.life
        const env = still ? 0.45 : Math.sin(Math.PI * Math.min(Math.max(t, 0), 1)) ** 2
        const twinkle = still ? 1 : 0.7 + 0.3 * Math.sin(clock * s.tw + s.phase)
        const a = s.peak * env * twinkle
        if (a < 0.02) continue
        const x = s.x * w
        const y = s.y * h
        ctx.globalAlpha = a
        ctx.fillStyle = s.warm ? '#bfe9ff' : '#e8f7ff'
        ctx.beginPath()
        ctx.arc(x, y, s.r, 0, 6.2832)
        ctx.fill()
        if (s.r > 1.3) {
          // soft cross flare on the brighter stars
          ctx.globalAlpha = a * 0.5
          ctx.fillRect(x - s.r * 4, y - 0.4, s.r * 8, 0.8)
          ctx.fillRect(x - 0.4, y - s.r * 4, 0.8, s.r * 8)
        }
      }
      ctx.globalAlpha = 1
    }

    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min((now - last) / 1000, 0.1) // clamp so a background tab cannot cause a jump
      last = now
      clock += dt
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        s.age += dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        if (s.age >= s.life || s.y > 1.05) stars[i] = makeStar(false)
      }
      draw(false)
    }

    const stop = () => cancelAnimationFrame(raf)
    const start = () => {
      stop()
      if (reduced.matches) {
        draw(true)
        return
      }
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const onVisibility = () => (document.hidden ? stop() : start())
    const onResize = () => {
      resize()
      start()
    }

    resize()
    start()
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisibility)
    reduced.addEventListener('change', start)
    return () => {
      stop()
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      reduced.removeEventListener('change', start)
    }
  }, [])

  return (
    <div className="space" aria-hidden="true">
      <canvas ref={ref} className="space-stars" />
    </div>
  )
}
