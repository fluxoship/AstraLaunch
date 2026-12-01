// Brand pieces: the spaceship mark and the AstraLaunch wordmark.

const SHIP = (
  <>
    <path d="M32 6C39 15 42 27 41 40L32 47L23 40C22 27 25 15 32 6Z" fill="url(#astra-g)" />
    <path d="M24 33L12 46V53L25 47Z M40 33L52 46V53L39 47Z" fill="#1d4fd0" />
    <circle cx="32" cy="23" r="4.2" fill="#07090d" />
    <circle cx="32" cy="23" r="2" fill="#7fe3ff" />
    <path d="M28 50Q32 62 36 50Z" fill="#9ff0ff" />
  </>
)

const GRAD = (
  <defs>
    <linearGradient id="astra-g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#00d4ff" />
      <stop offset="1" stopColor="#2563eb" />
    </linearGradient>
  </defs>
)

// Ship on its own, no tile. Used next to the wordmark and in loaders.
export function ShipMark({ size = 28, className = '' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      {GRAD}
      {SHIP}
    </svg>
  )
}

// Same geometry as /favicon.svg
export function Monogram({ size = 28 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      {GRAD}
      <rect width="64" height="64" rx="14" fill="#07090d" />
      <rect x="1" y="1" width="62" height="62" rx="13" fill="none" stroke="#00d4ff" strokeOpacity=".35" strokeWidth="2" />
      {SHIP}
    </svg>
  )
}

// Star dots that blink inside the "Astra" glass. Position and timing are set in CSS variables;
// only opacity and transform animate, so the motion stays on the GPU.
const DOTS = [
  [8, 22, 0], [24, 70, 1.3], [41, 28, 2.6], [57, 64, 0.7], [72, 24, 3.4], [88, 60, 1.9],
]

export function Logo({ size = 26, mark = true }) {
  return (
    <span className="logo" style={{ fontSize: size }} role="img" aria-label="AstraLaunch">
      {mark && <ShipMark size={Math.round(size * 1.25)} className="logo-ship" />}
      <span className="astra" aria-hidden="true">
        <span className="astra-text">Astra</span>
        {DOTS.map(([x, y, d], i) => (
          <i key={i} className="astra-dot" style={{ '--x': `${x}%`, '--y': `${y}%`, '--d': `${d}s` }} />
        ))}
      </span>
      <span className="launch" aria-hidden="true">Launch</span>
    </span>
  )
}
