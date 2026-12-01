import { Component } from 'react'

export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('AstraLaunch render error:', error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="panel empty" role="alert">
        <h2>Something broke on this screen</h2>
        <p>{this.state.error.message || 'Unexpected error.'}</p>
        <div className="row">
          <button className="btn primary" onClick={() => this.setState({ error: null })}>Try again</button>
          <a className="btn" href="/">Back to the hub</a>
        </div>
      </div>
    )
  }
}
