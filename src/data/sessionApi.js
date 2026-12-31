// Saves and loads chats by codename in the Firebase Realtime Database: sessions/<codename>

import { get, ref, serverTimestamp, update } from 'firebase/database'
import { db } from './firebase'
import { checkCodename } from './codename'
import { rememberTutorLocally, tutors } from './tutors'

const TIMEOUT_MS = 10000
const MAX_MESSAGES = 1000
const MAX_TEXT = 50000

// a codename must match the rules, so it can never become a strange database path
const valid = (name) => typeof name === 'string' && name.length <= 24 && checkCodename(name) === ''

// gives up when the database does not answer in time
const withTimeout = (promise) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
  ])

const sessionRef = (codename) => ref(db, `sessions/${codename}`)

// Firebase hands lists back as arrays, or as objects when it has gaps
const toList = (raw) => (Array.isArray(raw) ? raw : raw ? Object.values(raw) : [])

const clean = (list) =>
  list
    .filter(Boolean)
    .map((m, i) => ({ id: Number.isFinite(m.id) ? m.id : i, role: m.role, text: String(m.text ?? '') }))

// which tutor a saved session belongs to. If the database has no tutorId, the first message
// tells us: every chat starts with that tutor's own greeting, which is saved with the messages
function tutorOf(data, messages, codename) {
  if (tutors.some((t) => t.id === data?.tutorId)) return data.tutorId
  return tutors.find((t) => t.greeting(codename) === messages[0]?.text)?.id
}

// the saved study plan, or null
function cleanGuide(g) {
  if (!g || typeof g.text !== 'string') return null
  const topics = toList(g.topics).map((t) => ({
    title: String(t?.title ?? ''),
    goal: String(t?.goal ?? ''),
    parts: toList(t?.parts),
  }))
  if (!topics.length) return null
  return {
    name: String(g.name ?? 'file.pdf'),
    text: g.text,
    topics,
    current: Number.isInteger(g.current) ? g.current : -1,
    done: toList(g.done).filter(Number.isInteger),
  }
}

async function writeGuide(codename, changes) {
  if (!db || !valid(codename)) return false
  try {
    await withTimeout(update(sessionRef(codename), { ...changes, updatedAt: serverTimestamp() }))
    return true
  } catch (err) {
    console.error('Could not save the study plan:', err)
    return false
  }
}

// saves a whole study plan (null removes it)
export const saveGuide = (codename, guide) => writeGuide(codename, { guide })

// saves only how far the user got
export const saveGuideProgress = (codename, current, done) =>
  writeGuide(codename, { 'guide/current': current, 'guide/done': done })

// returns { ok: true, messages, tutorHistory, guide } | { ok: false, notFound: true } | { ok: false, offline: true }
export async function loadSession(codename) {
  if (!db) return { ok: false, offline: true }
  if (!valid(codename)) return { ok: false, notFound: true }

  try {
    const snap = await withTimeout(get(sessionRef(codename)))
    if (!snap.exists()) return { ok: false, notFound: true }

    const data = snap.val()

    const messages = clean(toList(data?.messages))

    // the tutor this session was started with, so any device opens the same one
    const tutorId = tutorOf(data, messages, codename)
    if (tutorId) {
      rememberTutorLocally(codename, tutorId)
      // put a missing tutorId back into the database
      if (data?.tutorId !== tutorId) {
        update(sessionRef(codename), { tutorId }).catch((err) =>
          console.error('Could not save the tutor:', err)
        )
      }
    }

    return {
      ok: true,
      messages,
      tutorHistory: clean(toList(data?.tutorHistory)),   // Tutoring Mode history (empty if none yet)
      guide: cleanGuide(data?.guide),
    }
  } catch (err) {
    console.error('Could not load the session:', err)
    return { ok: false, offline: true }
  }
}

// returns true when saved, false when it failed
export async function saveSession(codename, messages, tutorHistory) {
  if (!db || !valid(codename)) return false

  try {
    // update (not set), so the saved tutor next to the messages stays
    await withTimeout(
      update(sessionRef(codename), {
        messages: messages.slice(-MAX_MESSAGES).map((m, i) => ({
          id: Number.isFinite(m.id) ? m.id : i,
          role: m.role,
          text: String(m.text ?? '').slice(0, MAX_TEXT),
        })),
        // only written when given, so saving the chat never wipes the tutoring history
        ...(Array.isArray(tutorHistory) && {
          tutorHistory: tutorHistory.slice(-MAX_MESSAGES).map((m, i) => ({
            id: Number.isFinite(m.id) ? m.id : i,
            role: m.role,
            text: String(m.text ?? '').slice(0, MAX_TEXT),
          })),
        }),
        updatedAt: serverTimestamp(),
      })
    )
    return true
  } catch (err) {
    console.error('Could not save the session:', err)
    return false
  }
}

// returns true (taken), false (free), or null (the database is not reachable)
export async function sessionExists(codename) {
  const result = await loadSession(codename)
  if (result.ok) return true
  if (result.notFound) return false
  return null
}