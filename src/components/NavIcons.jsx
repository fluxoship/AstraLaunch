// Sharp, geometric 24px line icons for the sidebar. They inherit colour from the button.
const PATHS = {
  games: (
    <>
      <path d="M6.5 7.5h11l3.5 8.5-3 2-3-3h-6l-3 3-3-2z" />
      <path d="M8.5 10.5v3M7 12h3" />
      <path d="M15.5 10.6v.01M17.5 12.4v.01" />
    </>
  ),
  leaderboard: (
    <>
      <path d="M3 20.5h18" />
      <path d="M4.5 20.5v-7h5v7M9.5 20.5V6h5v14.5M14.5 20.5v-10h5v10" />
      <path d="M12 3.2v.01" />
    </>
  ),
  chat: (
    <>
      <path d="M4 5h16v11h-8l-4 4v-4H4z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </>
  ),
  help: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7" />
      <path d="M12 16.7v.01" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="6.5" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </>
  ),
}

export function NavIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" strokeLinecap="square" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  )
}

// Same geometry as /favicon.svg
export function Monogram({ size = 28 }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="12" fill="#0a0c0f" />
      <rect x="1" y="1" width="62" height="62" rx="11" fill="none" stroke="#1f242e" strokeWidth="2" />
      <path fill="#39ff14" d="M14 15H50V23L28.5 41H50V49H14V41L35.5 23H14Z" />
    </svg>
  )
}
