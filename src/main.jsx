import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { AppProvider } from './context/AppContext.jsx'
import { AchievementsProvider } from './context/AchievementsContext.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { installLinkInterceptor } from './lib/router.js'
import './styles.css'

installLinkInterceptor()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AppProvider>
        <AchievementsProvider>
          <App />
        </AchievementsProvider>
      </AppProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
