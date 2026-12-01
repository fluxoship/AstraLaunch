// Newest first. Types: New, Redesigned, Improved.
export const CHANGELOG = [
  {
    version: 'v2.0',
    date: '2026-11-30',
    title: 'AstraLaunch',
    summary: 'ZyrLaunch is now AstraLaunch: a new identity, a new space-dark interface and a progression system.',
    changes: [
      { type: 'New', text: 'Achievements: 14 goals across sign-in, friends, feedback, playing every game and score milestones, saved to your account.' },
      { type: 'New', text: 'Updates log with release history, right here in the sidebar.' },
      { type: 'New', text: 'A custom Lost in Space page for links that lead nowhere.' },
      { type: 'New', text: 'Unlock notifications that appear the moment you earn an achievement.' },
      { type: 'Redesigned', text: 'ZyrLaunch is now AstraLaunch, and Zyr Strike is now Astra Strike. Your scores, saves and playtime carried over.' },
      { type: 'Redesigned', text: 'New obsidian and cyan-blue look with a floating sidebar, floating game cards and a quiet star field behind every page.' },
      { type: 'Redesigned', text: 'Game library cards now use full artwork with a rocket Launch button.' },
      { type: 'Redesigned', text: 'New logo, icons, favicon and social preview image.' },
      { type: 'Redesigned', text: 'Sign in screen and loading states rebuilt around the new spaceship.' },
      { type: 'Improved', text: 'Clean URLs: pages now live at /play/astra-strike instead of /#/play/zyr-strike. Old links still work.' },
      { type: 'Improved', text: 'Game artwork falls back to a clean placeholder if an image does not load.' },
    ],
  },
  {
    version: 'v1.0',
    date: null,
    title: 'Launch',
    summary: 'The first public release.',
    changes: [
      { type: 'New', text: 'Browser games with a launcher: Minecraft (Eaglercraft), a 3D shooter, Road Escape, Drift Hunters, Slope Rush, Neon Snake and Reflex Test.' },
      { type: 'New', text: 'Username and password accounts, guest play, cloud saves and playtime tracking.' },
      { type: 'New', text: 'Leaderboards, friends, chat and match invites.' },
    ],
  },
]

export const CURRENT_VERSION = CHANGELOG[0].version
