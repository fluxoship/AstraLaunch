import { lazy } from 'react'

// scored: appears on leaderboards (higher is better for every scored game).
// pvp: shown with a crimson badge.
export const GAMES = [
  {
    id: 'minecraft',
    title: 'Minecraft',
    kind: 'game',
    scored: true,
    category: 'Sandbox',
    tags: ['3D', 'sandbox', 'building'],
    blurb: 'Voxel sandbox in your browser. Pick a version, then build and break.',
    description:
      'A self-contained first-person voxel sandbox with procedural terrain, trees, water and a full block palette. Choose a version before you launch: each one changes how the game looks and plays, from instant-break Classic to sprinting and sword fights in 1.8.9 and a day and night cycle in 1.21. Your world and builds are saved.',
    scoreLabel: 'points',
    controls: [
      ['W A S D', 'Move'],
      ['Space', 'Jump (double-tap to fly in Classic)'],
      ['Shift', 'Sprint (1.8.9 and 1.21), descend while flying'],
      ['Mouse', 'Look around'],
      ['Left click', 'Break a block (hold) or attack'],
      ['Right click', 'Place a block, or block-hit with a sword'],
      ['1 - 9, wheel', 'Choose a hotbar slot'],
      ['Q / E', 'Previous or next hotbar page'],
      ['Esc', 'Pause and version menu'],
    ],
    needsMouse: true,
    Component: lazy(() => import('./Minecraft.jsx')),
  },
  {
    id: 'zyr-strike',
    title: 'Zyr Strike',
    kind: 'game',
    scored: true,
    pvp: true,
    category: '3D Shooter',
    tags: ['3D', 'shooter', 'action'],
    blurb: 'First-person tactical shooter. Hold the arena against waves of bots.',
    description:
      'Bots flood a neon-lit arena in escalating waves. Use cover, aim for the head, and manage your magazine. Clearing a wave heals you and refills ammo.',
    scoreLabel: 'points',
    controls: [
      ['W A S D', 'Move'],
      ['Shift', 'Sprint'],
      ['Mouse', 'Aim'],
      ['Left click', 'Fire (hold for auto)'],
      ['R', 'Reload'],
      ['Esc', 'Pause'],
    ],
    needsMouse: true,
    Component: lazy(() => import('./TacticalShooter.jsx')),
  },
  {
    id: 'road-escape',
    title: 'Road Escape',
    kind: 'game',
    scored: true,
    category: 'Racing',
    tags: ['3D', 'driving', 'arcade', 'action'],
    blurb: 'High-speed highway traffic evasion, police pursuit, and nitro boosts.',
    description:
      'Slam the gas, weave through frantic highway traffic, evade police cruisers, and collect nitro boosts as speeds escalate. Control your ride with keyboard or touch controls. Your high score and escape stats are saved.',
    scoreLabel: 'points',
    controls: [
      ['A / D or Arrow keys', 'Steer left and right'],
      ['W / Up / Shift', 'Nitro Boost'],
      ['Space or Enter', 'Start / Restart'],
    ],
    Component: lazy(() => import('./roadescape.jsx')),
  },
  {
    id: 'slope-rush',
    title: 'Slope Rush',
    kind: 'game',
    scored: true,
    category: 'Runner',
    tags: ['3D', 'runner', 'arcade', 'fast'],
    blurb: 'High-speed 3D perspective track runner. Dodge barriers and survive!',
    description:
      'Plummet down a neon perspective tunnel at breathtaking speed. Shift left and right to dodge rotating walls, gaps, and obstacles as the track twists and accelerates. Keyboard and touch controls included.',
    scoreLabel: 'meters',
    controls: [
      ['A / D or Arrow keys', 'Move left and right'],
      ['Space or Enter', 'Start / Restart'],
      ['Touch buttons', 'Steer on touch screens'],
    ],
    Component: lazy(() => import('./sloperush.jsx')),
  },
  {
    id: 'neon-snake',
    title: 'Neon Snake',
    kind: 'game',
    scored: true,
    category: 'Arcade',
    tags: ['arcade', 'classic'],
    blurb: 'Eat, grow, and do not bite yourself. Speeds up as you score.',
    description: 'The arcade classic. Each apple adds ten points and the pace picks up as you grow.',
    scoreLabel: 'points',
    controls: [
      ['Arrow keys or W A S D', 'Steer'],
      ['Space or Enter', 'Start or restart'],
      ['Swipe', 'Steer on touch screens'],
    ],
    Component: lazy(() => import('./Snake.jsx')),
  },
  {
    id: 'reflex-test',
    title: 'Reflex Test',
    kind: 'game',
    scored: true,
    category: 'Reaction',
    tags: ['reaction', 'casual'],
    blurb: 'Five rounds. Click the moment the screen turns green.',
    description: 'Wait for the pad to turn green, then react. Your score is based on your average over five rounds.',
    scoreLabel: 'points',
    controls: [
      ['Click, tap or Space', 'React and advance'],
    ],
    Component: lazy(() => import('./Reflex.jsx')),
  },
]

export const getGame = (id) => GAMES.find((g) => g.id === id)
