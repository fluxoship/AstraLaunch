export function cloudMessage(e) {
  const code = e?.code || ''
  if (code === 'permission-denied') {
    return 'Firestore blocked this request. Publish firestore.rules from the repo in the Firebase console.'
  }
  if (code === 'unavailable' || (code === 'failed-precondition' && /offline/i.test(e?.message || ''))) {
    return 'Cannot reach Firebase. Check your connection.'
  }
  return e?.message || 'Something went wrong. Try again.'
}

export function authMessage(e) {
  const map = {
    'auth/invalid-credential': 'Username or password is incorrect.',
    'auth/wrong-password': 'Username or password is incorrect.',
    'auth/user-not-found': 'Username or password is incorrect.',
    'auth/email-already-in-use': 'That username is taken.',
    'auth/weak-password': 'Use a password with at least 6 characters.',
    'auth/invalid-email': 'That username cannot be used. Stick to letters, numbers and underscores.',
    'auth/popup-closed-by-user': 'The Google window closed before sign-in finished.',
    'auth/cancelled-popup-request': 'The Google window closed before sign-in finished.',
    'auth/popup-blocked': 'Your browser blocked the Google pop-up. Allow pop-ups for this site and try again.',
    'auth/unauthorized-domain':
      'This domain is not authorized in Firebase. Add it under Authentication > Settings > Authorized domains.',
    'auth/operation-not-allowed': 'Enable the Email/Password provider in the Firebase console (it powers username sign-in), plus Google if you use it.',
    'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
  }
  return map[e?.code] || cloudMessage(e)
}
