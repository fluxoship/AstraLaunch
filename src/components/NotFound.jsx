import { ShipMark } from './Brand'

export default function NotFound() {
  return (
    <section className="lost" aria-labelledby="lost-title">
      <div className="lost-orbit" aria-hidden="true">
        <span className="lost-planet" />
        <span className="lost-ship"><ShipMark size={44} /></span>
      </div>
      <p className="lost-code">404</p>
      <h1 id="lost-title" className="lost-title">Lost in Space</h1>
      <p className="lost-text">This page drifted out of range, or it never existed. Head back to base and pick a game.</p>
      <a className="btn launch" href="/">Return to the AstraLaunch hub</a>
    </section>
  )
}
