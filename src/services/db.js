import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase'
import { normalizeProgress } from '../lib/storage'

/* ---------- Usernames & profiles ---------- */

export async function isUsernameAvailable(name) {
  const snap = await getDoc(doc(db, 'usernames', name.toLowerCase()))
  return !snap.exists()
}

export async function getProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid))
  return snap.exists() ? { uid, ...snap.data() } : null
}

// Claims a unique username (usernames/{lowercase}) and creates users/{uid} atomically.
export async function claimUsername(uid, name) {
  const lower = name.toLowerCase()
  await runTransaction(db, async (tx) => {
    const nameRef = doc(db, 'usernames', lower)
    const userRef = doc(db, 'users', uid)
    const [nameSnap, userSnap] = await Promise.all([tx.get(nameRef), tx.get(userRef)])

    if (nameSnap.exists() && nameSnap.data().uid !== uid) throw new Error('That username is taken.')
    if (userSnap.exists() && userSnap.data().usernameLower && userSnap.data().usernameLower !== lower) {
      throw new Error('This account already has a username.')
    }
    if (!nameSnap.exists()) tx.set(nameRef, { uid })
    tx.set(
      userRef,
      {
        uid,
        username: name,
        usernameLower: lower,
        updatedAt: serverTimestamp(),
        ...(userSnap.exists() ? {} : { createdAt: serverTimestamp(), totalPlaytime: 0, totalScore: 0 }),
      },
      { merge: true },
    )
  })
}

/* ---------- Progress (playtime, saves, personal bests) ---------- */

const progressRef = (uid) => doc(db, 'users', uid, 'private', 'progress')

export async function getCloudProgress(uid) {
  const snap = await getDoc(progressRef(uid))
  return normalizeProgress(snap.exists() ? snap.data() : null)
}

export async function saveCloudProgress(uid, progress, totals) {
  await setDoc(progressRef(uid), {
    playtime: progress.playtime,
    saves: progress.saves,
    best: progress.best,
    updatedAt: serverTimestamp(),
  })
  await setDoc(doc(db, 'users', uid), { ...totals, updatedAt: serverTimestamp() }, { merge: true })
}

/* ---------- Leaderboards (higher is better for every game) ---------- */

export async function submitScore(uid, username, gameId, score) {
  await setDoc(doc(db, 'leaderboards', gameId, 'scores', uid), {
    uid,
    username,
    score,
    updatedAt: serverTimestamp(),
  })
}

export async function fetchGameBoard(gameId) {
  const q = query(collection(db, 'leaderboards', gameId, 'scores'), orderBy('score', 'desc'), limit(25))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

export async function fetchOverallBoard() {
  const q = query(collection(db, 'users'), orderBy('totalScore', 'desc'), limit(25))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
}

/* ---------- Friends (one doc per pair, id = sorted uids) ---------- */

export const pairId = (a, b) => [a, b].sort().join('_')

export async function sendFriendRequest(me, targetName) {
  const lower = targetName.trim().toLowerCase()
  if (!lower) throw new Error('Enter a username.')
  const nameSnap = await getDoc(doc(db, 'usernames', lower))
  if (!nameSnap.exists()) throw new Error('No player with that username.')
  const toUid = nameSnap.data().uid
  if (toUid === me.uid) throw new Error('That is your own username.')

  const ref = doc(db, 'friendships', pairId(me.uid, toUid))
  const existing = await getDoc(ref)
  if (existing.exists()) {
    throw new Error(existing.data().status === 'accepted' ? 'You are already friends.' : 'A request is already pending.')
  }
  const target = await getDoc(doc(db, 'users', toUid))
  await setDoc(ref, {
    members: [me.uid, toUid],
    from: me.uid,
    to: toUid,
    fromName: me.username,
    toName: target.exists() ? target.data().username : targetName.trim(),
    status: 'pending',
    createdAt: serverTimestamp(),
  })
}

export const acceptRequest = (id) => updateDoc(doc(db, 'friendships', id), { status: 'accepted' })
export const removeFriendship = (id) => deleteDoc(doc(db, 'friendships', id))

export function subscribeFriendships(uid, onData, onError) {
  const q = query(collection(db, 'friendships'), where('members', 'array-contains', uid))
  return onSnapshot(q, (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), onError)
}

/* ---------- Chat (chats/global or chats/{friendshipId}) ---------- */

export function subscribeMessages(chatId, onData, onError) {
  const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'desc'), limit(60))
  return onSnapshot(
    q,
    (snap) =>
      onData(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))
          .reverse(),
      ),
    onError,
  )
}

export function sendMessage(chatId, me, text) {
  return addDoc(collection(db, 'chats', chatId, 'messages'), {
    uid: me.uid,
    username: me.username,
    text: text.trim().slice(0, 500),
    createdAt: serverTimestamp(),
  })
}

/* ---------- Player lookup (exact username, for the Friends page) ---------- */

export async function lookupPlayer(name) {
  const lower = String(name || '').trim().toLowerCase()
  if (!/^[a-z0-9_]{3,16}$/.test(lower)) throw new Error('Use 3 to 16 letters, numbers or underscores.')
  const nameSnap = await getDoc(doc(db, 'usernames', lower))
  if (!nameSnap.exists()) throw new Error('No player with that username.')
  const uid = nameSnap.data().uid
  const snap = await getDoc(doc(db, 'users', uid))
  if (!snap.exists()) throw new Error('No player with that username.')
  const d = snap.data()
  return { uid, username: d.username, totalScore: d.totalScore || 0, totalPlaytime: d.totalPlaytime || 0 }
}

/* ---------- Astra Strike invites (invites/{autoId}; members = [from, to]) ---------- */

// 5 characters, no 0/O/1/I, same shape as the Minecraft shared-world codes.
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const makeRoomCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => ROOM_ALPHABET[b % ROOM_ALPHABET.length]).join('')

// friendship is an accepted friendships/{id} doc (with its id). Returns the new room code.
export async function sendInvite(me, friendship, mode) {
  const toUid = friendship.from === me.uid ? friendship.to : friendship.from
  const toName = friendship.from === me.uid ? friendship.toName : friendship.fromName
  const room = makeRoomCode()
  await addDoc(collection(db, 'invites'), {
    members: [me.uid, toUid],
    from: me.uid,
    to: toUid,
    fromName: me.username,
    toName,
    friendshipId: friendship.id,
    game: 'astra-strike',
    mode, // 'duel' | 'coop'
    room,
    status: 'pending',
    createdAt: serverTimestamp(),
  })
  return room
}

export const respondInvite = (id, status) => updateDoc(doc(db, 'invites', id), { status }) // 'accepted' | 'declined'
export const removeInvite = (id) => deleteDoc(doc(db, 'invites', id))

export function subscribeInvites(uid, onData, onError) {
  const q = query(collection(db, 'invites'), where('members', 'array-contains', uid), limit(30))
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }))),
    onError,
  )
}

/* ---------- Feedback (write-only from the client; read it in the Firebase console) ---------- */

export function submitFeedback({ category, message, uid, username }) {
  return addDoc(collection(db, 'feedback'), {
    category,
    message: message.trim().slice(0, 1000),
    ...(uid ? { uid } : {}),
    ...(username ? { username } : {}),
    createdAt: serverTimestamp(),
  })
}

/* ---------- Achievements (users/{uid}/private/achievements, owner-only) ---------- */

const achievementsRef = (uid) => doc(db, 'users', uid, 'private', 'achievements')

export async function getAchievements(uid) {
  const snap = await getDoc(achievementsRef(uid))
  return snap.exists() ? snap.data() : null
}

export async function saveAchievements(uid, data) {
  await setDoc(achievementsRef(uid), { ...data, updatedAt: serverTimestamp() })
}
