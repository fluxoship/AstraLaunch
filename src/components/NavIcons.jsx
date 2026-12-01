// Clean 24px line icons with round caps. They inherit colour from the parent.
export { Monogram } from './Brand'

const PATHS = {
  games: (
    <>
      <rect x="3" y="7" width="18" height="11" rx="5" />
      <path d="M8 10.5v4M6 12.5h4" />
      <path d="M15.5 11.5h.01M17.5 13.5h.01" />
    </>
  ),
  leaderboard: (
    <>
      <path d="M4 20h16" />
      <rect x="4.5" y="12" width="4.5" height="8" rx="1" />
      <rect x="9.75" y="5" width="4.5" height="15" rx="1" />
      <rect x="15" y="9" width="4.5" height="11" rx="1" />
    </>
  ),
  chat: (
    <>
      <path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      <path d="M8 10h8M8 13h5" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v6a4 4 0 0 1-8 0z" />
      <path d="M8 6H5v1.5A3 3 0 0 0 8 10.5M16 6h3v1.5a3 3 0 0 1-3 3" />
      <path d="M12 14v3.5M8.5 20h7M9.5 17.5h5" />
    </>
  ),
  history: (
    <>
      <path d="M4 12a8 8 0 1 0 2.5-5.8" />
      <path d="M4 4.5v4h4" />
      <path d="M12 8v4.2l2.8 1.8" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.7" />
      <path d="M12 16.8h.01" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  rocket: (
    <>
      <path d="M12 3c3.5 2.2 5 5.6 5 9.5L12 17l-5-4.5C7 8.6 8.5 5.2 12 3z" />
      <circle cx="12" cy="9.5" r="1.8" />
      <path d="M7.5 13.5L4.5 16.5v2.5l3.5-1.5M16.5 13.5l3 3v2.5l-3.5-1.5" />
      <path d="M10.5 19.5c.3 1 .8 1.6 1.5 2 .7-.4 1.2-1 1.5-2" />
    </>
  ),
}

export function NavIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  )
}

// Achievement glyphs, same line style.
const ACH = {
  link: (<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>),
  user: (<><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.7-3.6 3.5-5.5 7-5.5s6.3 1.9 7 5.5" /></>),
  users: (<><circle cx="9" cy="8.5" r="3" /><path d="M3 19c.6-3.2 3-4.8 6-4.8s5.4 1.6 6 4.8" /><path d="M16 5.8a3 3 0 0 1 0 5.4M18 14.6c1.6.6 2.7 2 3 4.4" /></>),
  message: (<><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" /><path d="M8 10h8M8 13h5" /></>),
  play: (<><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5.5 3.5-5.5 3.5z" /></>),
  orbit: (<><circle cx="12" cy="12" r="2.2" /><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-30 12 12)" /><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(30 12 12)" /></>),
  car: (<><path d="M4 15v-3l2-4.5h12l2 4.5v3" /><path d="M3.5 15h17v2.5h-17zM7 12h10" /><path d="M7 19.5v-2M17 19.5v-2" /></>),
  bolt: (<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />),
  snake: (<><path d="M5 18c0-3 2-4 5-4s5-1 5-4-2-4-4-4" /><circle cx="11" cy="6" r="1.2" /><path d="M17 18h2" /></>),
  crosshair: (<><circle cx="12" cy="12" r="6.5" /><path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5" /></>),
  road: (<><path d="M9 3L5 21M15 3l4 18" /><path d="M12 5v2.5M12 11v2.5M12 17v2.5" /></>),
  slope: (<><path d="M12 3.5L21 20H3z" /><path d="M12 10l3.5 7h-7z" /></>),
  star: (<path d="M12 3.5l2.5 5.3 5.8.8-4.2 4.1 1 5.8-5.1-2.7-5.1 2.7 1-5.8-4.2-4.1 5.8-.8z" />),
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>),
  lock: (<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>),
}

export function AchIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" focusable="false">
      {ACH[name] || ACH.star}
    </svg>
  )
}
