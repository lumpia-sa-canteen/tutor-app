// Memory fragments: built from the lessons in sessions/<codename>/tutorHistory,
// with progress saved in sessions/<codename>/memories
import { get, ref, set } from 'firebase/database';
import { db } from './firebase';
import { loadSession } from './sessionApi';

const DAY = 24 * 60 * 60 * 1000;
const DAYS_SOLID = [1, 3, 7, 14]; // how long a memory lasts at level 1, 2, 3, 4

// Firebase keys can't contain . # $ [ ] /
const keyOf = (title) => title.toLowerCase().replace(/[.#$[\]/\s]+/g, '-').slice(0, 80);

export function statusOf(memory) {
  if (!memory?.level) return 'lost';
  return Date.now() - memory.last < DAYS_SOLID[memory.level - 1] * DAY ? 'solid' : 'fading';
}

export async function loadFragments(codename) {
  const session = await loadSession(codename);
  if (!session.ok) throw new Error('Could not load the session');

  let saved = {};
  try {
    saved = (await get(ref(db, `sessions/${codename}/memories`))).val() || {};
  } catch (err) {
    console.error('Could not load memories:', err);
  }

  const found = new Map(); // one fragment per lesson title, newest wins
  for (const m of session.tutorHistory) {
    if (m.role !== 'bot') continue;
    try {
      const lesson = JSON.parse(m.text);
      if (!lesson.title || !lesson.code) continue;
      const key = keyOf(lesson.title);
      found.set(key, { key, lesson, memory: saved[key] });
    } catch {
      // not a lesson, skip it
    }
  }
  return [...found.values()];
}

// passing raises the level only when the memory needed a review
export async function restoreFragment(codename, { key, memory }) {
  const status = statusOf(memory);
  const level = status === 'solid' ? memory.level : Math.min((memory?.level || 0) + 1, 4);
  const next = { level, last: Date.now() };
  let saved = true;
  try {
    await set(ref(db, `sessions/${codename}/memories/${key}`), next);
  } catch (err) {
    console.error('Could not save the memory:', err);
    saved = false;
  }
  return { memory: next, saved };
}