import { MC_VERSIONS } from '../lib/mcVersions'

export default function VersionChooser({ value, onChange, compact = false }) {
  return (
    <div className={`versions ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="Minecraft version">
      {MC_VERSIONS.map((v) => (
        <button
          key={v.id}
          type="button"
          role="radio"
          aria-checked={value === v.id}
          className={`ver ${value === v.id ? 'on' : ''}`}
          onClick={() => onChange(v.id)}
        >
          <span className="ver-name">{v.label}</span>
          <span className="ver-tag">{v.tag}</span>
          {!compact && <span className="ver-blurb">{v.blurb}</span>}
        </button>
      ))}
    </div>
  )
}
