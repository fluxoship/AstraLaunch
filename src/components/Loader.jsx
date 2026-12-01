import { ShipMark } from './Brand'

// Replaces spinners: a small ship flies along a faint trail. Transform and opacity only.
export default function Loader({ label = 'Loading', block = false }) {
  return (
    <div className={`loader ${block ? 'block' : ''}`} role="status" aria-live="polite">
      <span className="loader-lane" aria-hidden="true">
        <span className="loader-trail" />
        <span className="loader-ship"><ShipMark size={26} /></span>
      </span>
      <span className="loader-label">{label}</span>
    </div>
  )
}
