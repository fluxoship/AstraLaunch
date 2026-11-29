const G1 = '#39ff14'
const G2 = '#22ff55'
const SILVER = '#c9ced8'
const GREY = '#5b6573'
const INK = '#12151b'
const RED = '#ef4444'
const EDGE = '#0a0c0f'

const ICONS = {
  minecraft: (
    <>
      <polygon points="7,19 32,33 32,59 7,45" fill="#7a4e28" stroke={EDGE} strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="57,19 32,33 32,59 57,45" fill="#5d3b1d" stroke={EDGE} strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="7,19 32,33 32,41 7,27" fill="#3f8f26" />
      <polygon points="57,19 32,33 32,41 57,27" fill="#2f6f1c" />
      <polygon points="32,5 57,19 32,33 7,19" fill="#5fbf3a" stroke={EDGE} strokeWidth="1.5" strokeLinejoin="round" />
      <polygon points="30,11 36,14 30,17 24,14" fill="#7be05a" />
      <polygon points="42,19 47,22 42,25 37,22" fill="#4aa52c" />
      <polygon points="18,20 23,23 18,26 13,23" fill="#4aa52c" />
      <polygon points="13,38 18,41 18,45 13,42" fill="#5b3a1c" />
      <polygon points="22,45 26,47 26,51 22,49" fill="#8c5d31" />
      <polygon points="40,45 45,42 45,46 40,49" fill="#4a2f16" />
      <polygon points="50,34 53,32 53,36 50,38" fill="#7a4e28" />
    </>
  ),
  'zyr-strike': (
    <>
      <circle cx="32" cy="32" r="20" fill="none" stroke={G1} strokeWidth="3" />
      <circle cx="32" cy="32" r="10" fill="none" stroke={SILVER} strokeWidth="1.5" strokeDasharray="3 3" />
      <path d="M32 4v14M32 46v14M4 32h14M46 32h14" stroke={G1} strokeWidth="3" strokeLinecap="square" />
      <path d="M8 18V8h10M56 18V8H46M8 46v10h10M56 46v10H46" fill="none" stroke={GREY} strokeWidth="2" />
      <circle cx="32" cy="32" r="3" fill={RED} />
    </>
  ),
  'neon-snake': (
    <>
      <path d="M16 52C5 46 8 32 28 32C48 32 56 22 44 14C34 8 18 12 22 24" fill="none" stroke="#0b5a1a" strokeWidth="11" strokeLinecap="round" />
      <path d="M16 52C5 46 8 32 28 32C48 32 56 22 44 14C34 8 18 12 22 24" fill="none" stroke={G2} strokeWidth="8" strokeLinecap="round" />
      <path d="M16 52C5 46 8 32 28 32C48 32 56 22 44 14C34 8 18 12 22 24" fill="none" stroke="#0b5a1a" strokeWidth="8" strokeDasharray="2 9" />
      <ellipse cx="22" cy="24" rx="7" ry="6" fill={G1} stroke="#0b5a1a" strokeWidth="2" />
      <circle cx="20" cy="22" r="1.8" fill={EDGE} />
      <circle cx="25" cy="22" r="1.8" fill={EDGE} />
      <path d="M22 30v6l-3 3M22 36l3 3" fill="none" stroke={RED} strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  'reflex-test': (
    <>
      <rect x="27" y="3" width="10" height="5" fill={GREY} />
      <path d="M32 8v5" stroke={GREY} strokeWidth="3" />
      <path d="M49 15l4-4" stroke={SILVER} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="37" r="24" fill={INK} stroke={SILVER} strokeWidth="3" />
      <path d="M32 17v3M32 54v3M12 37h3M49 37h3" stroke={GREY} strokeWidth="2" />
      <polygon points="37,18 21,39 30,39 26,57 44,32 34,32" fill={G1} stroke={EDGE} strokeWidth="1" strokeLinejoin="round" />
    </>
  ),
  'road-escape': (
    <>
      <rect x="20" y="4" width="24" height="56" rx="6" fill={RED} stroke={EDGE} strokeWidth="2" />
      <rect x="22" y="14" width="20" height="12" fill={INK} />
      <rect x="22" y="38" width="20" height="10" fill={INK} />
      <path d="M16 14h4v10h-4zM44 14h4v10h-4zM16 42h4v10h-4zM44 42h4v10h-4z" fill={G1} />
      <circle cx="32" cy="32" r="5" fill={G1} />
    </>
  ),
  'drift-hunters': (
    <>
      <path d="M8 58C10 44 20 38 34 36" fill="none" stroke={GREY} strokeWidth="3" strokeLinecap="round" />
      <path d="M15 60C17 49 25 44 37 42" fill="none" stroke={GREY} strokeWidth="3" strokeLinecap="round" />
      <circle cx="13" cy="46" r="6" fill={SILVER} opacity="0.35" />
      <circle cx="21" cy="40" r="5" fill={SILVER} opacity="0.3" />
      <circle cx="9" cy="38" r="4" fill={SILVER} opacity="0.22" />
      <g transform="rotate(38 41 28)">
        <rect x="31" y="8" width="20" height="40" rx="6" fill="#f97316" stroke={EDGE} strokeWidth="2" />
        <rect x="34" y="20" width="14" height="12" rx="2" fill={INK} />
        <rect x="35" y="9" width="2" height="9" fill="#f4f6fb" />
        <rect x="45" y="9" width="2" height="9" fill="#f4f6fb" />
        <rect x="29" y="12" width="3" height="9" fill={G1} />
        <rect x="50" y="12" width="3" height="9" fill={G1} />
        <rect x="31" y="42" width="20" height="4" fill={INK} />
      </g>
    </>
  ),
  'slope-rush': (
    <>
      <polygon points="32,4 56,56 8,56" fill="none" stroke={G1} strokeWidth="3" strokeLinejoin="round" />
      <polygon points="32,20 44,48 20,48" fill={RED} stroke={EDGE} strokeWidth="1.5" />
      <circle cx="32" cy="28" r="4" fill={G1} />
    </>
  ),
  default: (
    <>
      <rect x="6" y="20" width="52" height="28" rx="12" fill={INK} stroke={SILVER} strokeWidth="2.5" />
      <path d="M17 34h10M22 29v10" stroke={G1} strokeWidth="3" strokeLinecap="round" />
      <circle cx="43" cy="30" r="3" fill={G1} />
      <circle cx="49" cy="37" r="3" fill={GREY} />
    </>
  ),
}

export function GameIcon({ id, size = 64, title }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={title || id}>
      {ICONS[id] || ICONS.default}
    </svg>
  )
}

export function GameBanner({ id, title }) {
  return (
    <div className="banner-art">
      <span className="ghost left" aria-hidden="true"><GameIcon id={id} size={150} /></span>
      <span className="ghost right" aria-hidden="true"><GameIcon id={id} size={150} /></span>
      <GameIcon id={id} size={132} title={title} />
    </div>
  )
}
