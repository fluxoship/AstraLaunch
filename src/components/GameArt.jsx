import { useState } from 'react'
import { GameIcon } from './Icons'

// Game artwork with a clean fallback. Art is 3:4 (900x1200) so cards never jump while loading.
export default function GameArt({ game, className = '', priority = false }) {
  const [failed, setFailed] = useState(false)
  if (!game.art || failed) {
    return (
      <span className={`art art-fallback ${className}`} role="img" aria-label={`${game.title} artwork`}>
        <GameIcon id={game.id} size={96} title="" />
        <b>{game.title}</b>
      </span>
    )
  }
  return (
    <img
      className={`art ${className}`}
      src={game.art}
      alt={`${game.title} artwork`}
      width="900"
      height="1200"
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      draggable="false"
      onError={() => setFailed(true)}
    />
  )
}

// Details-page header: the game art as a card over a soft blurred copy of itself.
export function GameBanner({ game }) {
  return (
    <div className="banner-art" style={game.art ? { '--art': `url(${game.art})` } : undefined}>
      <div className="banner-card"><GameArt game={game} priority /></div>
    </div>
  )
}
