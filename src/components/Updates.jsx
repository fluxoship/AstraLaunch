import { CHANGELOG } from '../lib/changelog'

const ORDER = ['New', 'Redesigned', 'Improved']

const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : 'Initial release')

export default function Updates() {
  return (
    <section aria-label="Updates">
      <div className="lib-head">
        <h1 className="page-title">Updates</h1>
        <span className="pill cyan">{CHANGELOG[0].version}</span>
      </div>
      <div className="releases">
        {CHANGELOG.map((r, i) => (
          <article key={r.version} className="panel float release">
            <header className="release-head">
              <span className={`pill ${i === 0 ? 'cyan' : ''}`}>{r.version}</span>
              <h2>{r.title}</h2>
              <time className="hint" dateTime={r.date || undefined}>{fmtDate(r.date)}</time>
            </header>
            <p className="lede">{r.summary}</p>
            {ORDER.map((type) => {
              const list = r.changes.filter((c) => c.type === type)
              if (!list.length) return null
              return (
                <div key={type} className="change-group">
                  <span className={`tag ${type.toLowerCase()}`}>{type}</span>
                  <ul>{list.map((c) => <li key={c.text}>{c.text}</li>)}</ul>
                </div>
              )
            })}
          </article>
        ))}
      </div>
    </section>
  )
}
