import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

// All configuration comes from Vite env vars. Nothing is hardcoded.
const env = import.meta.env

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID, // optional
}

const required = {
  VITE_FIREBASE_API_KEY: config.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: config.authDomain,
  VITE_FIREBASE_PROJECT_ID: config.projectId,
  VITE_FIREBASE_STORAGE_BUCKET: config.storageBucket,
  VITE_FIREBASE_MESSAGING_SENDER_ID: config.messagingSenderId,
  VITE_FIREBASE_APP_ID: config.appId,
}

// Empty values and untouched .env.example placeholders both count as missing.
const isMissing = (v) => !v || !String(v).trim() || String(v).trim().startsWith('your_')

export const missingVars = Object.entries(required)
  .filter(([, v]) => isMissing(v))
  .map(([k]) => k)

let app = null
let auth = null
let db = null
let googleProvider = null
let error = ''

if (missingVars.length === 0) {
  try {
    app = initializeApp(config)
    auth = getAuth(app)
    db = getFirestore(app)
    googleProvider = new GoogleAuthProvider()
    googleProvider.setCustomParameters({ prompt: 'select_account' })

    if (!isMissing(config.measurementId)) {
      import('firebase/analytics')
        .then(({ isSupported, getAnalytics }) =>
          isSupported().then((ok) => ok && getAnalytics(app)),
        )
        .catch(() => {})
    }
  } catch (e) {
    error = e?.message || 'Firebase failed to initialize.'
    app = auth = db = googleProvider = null
  }
}

export const initError = error
export const firebaseReady = missingVars.length === 0 && !error
export { app, auth, db, googleProvider }
