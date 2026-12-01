import { GAMES } from '../games'

// value(ctx) returns the current progress number, or null while it cannot be known yet
// (for example the friend count before it has loaded). An achievement unlocks when value >= target.
// Score targets are plain numbers: tune them here.
//
// ctx: { googleLinked, friends, feedbackSent, playedIds: string[], best: {id: score} }

const best = (id) => (ctx) => ctx.best[id] || 0

export const ACHIEVEMENTS = [
  { id: 'docking', icon: 'link', title: 'Docking Complete', desc: 'Sign in with Google.', target: 1,
    value: (c) => (c.googleLinked ? 1 : 0) },
  { id: 'wingmate', icon: 'user', title: 'Wingmate', desc: 'Add your first friend.', target: 1,
    value: (c) => c.friends },
  { id: 'squadron', icon: 'users', title: 'Squadron Leader', desc: 'Add 5 friends.', target: 5,
    value: (c) => c.friends },
  { id: 'mission-report', icon: 'message', title: 'Mission Report', desc: 'Send feedback.', target: 1,
    value: (c) => (c.feedbackSent ? 1 : 0) },
  { id: 'ignition', icon: 'play', title: 'Ignition', desc: 'Play your first game.', target: 1,
    value: (c) => Math.min(1, c.playedIds.length) },
  { id: 'grand-tour', icon: 'orbit', title: 'Grand Tour', desc: 'Play every game in the library.', target: GAMES.length,
    value: (c) => GAMES.filter((g) => c.playedIds.includes(g.id)).length },
  { id: 'apex-drifter', icon: 'car', title: 'Apex Drifter', desc: 'Score 5,000 in Drift Hunters.', target: 5000, game: 'drift-hunters', value: best('drift-hunters') },
  { id: 'light-speed', icon: 'bolt', title: 'Light Speed', desc: 'Average under 250 ms in Reflex Test (750 points).', target: 750, game: 'reflex-test', value: best('reflex-test') },
  { id: 'void-serpent', icon: 'snake', title: 'Void Serpent', desc: 'Score 150 in Neon Snake.', target: 150, game: 'neon-snake', value: best('neon-snake') },
  { id: 'sharpshooter', icon: 'crosshair', title: 'Sharpshooter', desc: 'Score 2,500 in Astra Strike.', target: 2500, game: 'astra-strike', value: best('astra-strike') },
  { id: 'hyperlane', icon: 'road', title: 'Hyperlane Runner', desc: 'Score 2,500 in Road Escape.', target: 2500, game: 'road-escape', value: best('road-escape') },
  { id: 'gravity-well', icon: 'slope', title: 'Gravity Well', desc: 'Reach 1,500 meters in Slope Rush.', target: 1500, game: 'slope-rush', value: best('slope-rush') },
  { id: 'constellation', icon: 'star', title: 'Constellation', desc: 'Set a personal best in 3 different games.', target: 3,
    value: (c) => Object.values(c.best).filter((v) => v > 0).length },
  { id: 'deep-space', icon: 'clock', title: 'Deep Space', desc: 'Play for a combined hour.', target: 3600000,
    unit: 'time', value: (c) => c.totalPlaytime },
]
