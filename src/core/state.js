import { makeBag, migrateBag } from './bag.js'
import { initialLife, resetHouse, spendTime } from './life.js'
export const zones = ['station', 'park', 'market', 'lane', 'workshop', 'lake', 'center', 'forest']
export const events = new EventTarget()
export const emit = (key, detail) => events.dispatchEvent(new CustomEvent(key, { detail }))
export const on = (key, fn) => events.addEventListener(key, (e) => fn(e.detail))
export const clock = (m) =>
  [Math.floor(m / 60), Math.floor(m % 60)].map((x) => String(x).padStart(2, '0')).join(':')
export const sky = (day, t) =>
  ['snow', 'clear', 'clear', 'mist', 'snow', 'clear'][(day - 1 + Math.floor(t / 360) + 5) % 6]
export const fresh = () => ({
  version: 1,
  bag: makeBag(),
  area: 'village',
  life: initialLife(),
  day: 1,
  time: 8 * 60 + 15,
  weather: 'snow',
  pos: [0, 25],
  heading: Math.PI,
  yaw: 0,
  chapter: 0,
  step: 0,
  ended: false,
  clean: Object.fromEntries(zones.map((z) => [z, 0])),
  money: 0,
  tool: 'pick',
  tools: ['pick'],
  flags: {},
  bonds: {},
  words: {},
  done: {},
  chores: 0,
  album: ['town', '01', 'aleksei'],
  known: [],
  visits: {},
  found: {},
  listeningAt: '',
  routines: {},
  mode: 'TITLE',
})
export const S = fresh()
export const mastery = (w) => (!w ? 0 : w.right >= 3 ? 3 : w.right >= 1 ? 2 : 1)
export const practiced = () => Object.values(S.words).filter((w) => mastery(w) >= 2).length
export function learn(id, correct = false) {
  const w = (S.words[id] ??= { right: 0, heard: 0, due: 0 })
  w.heard++
  const now = (S.day - 1) * 1440 + S.time
  if (correct && now >= w.due) {
    w.right++
    w.due = now + [0, 10, 45, 240, 720, 1440][Math.min(w.right, 5)]
  }
  emit('word', id)
  return w
}
export function allowed(gate = {}) {
  return (
    practiced() >= (gate.practiced || 0) &&
    S.chores >= (gate.chores || 0) &&
    (!gate.flag || !!S.flags[gate.flag]) &&
    (!gate.zone || S.clean[gate.zone] >= gate.atLeast)
  )
}
export function collect(id) {
  if (id && !S.album.includes(id)) S.album.push(id)
}
export function tick(minutes) {
  const before = S.time,
    previousDay = S.day
  spendTime(S.life, minutes)
  S.time += minutes
  while (S.time >= 1440) {
    S.time -= 1440
    S.day++
    S.done = {}
    resetHouse(S.life)
    emit('newday')
  }
  S.weather = sky(S.day, S.time)
  if (S.time >= 420 && (before < 420 || previousDay !== S.day)) emit('morning')
}
export function save(slot = 'resume') {
  const key = 'gorodok.1.' + slot
  const record = JSON.stringify({ ...S, mode: 'EXPLORE', savedAt: Date.now() })
  try {
    localStorage.setItem(key, record)
  } catch {
    emit('storeError')
  }
  if (typeof indexedDB === 'undefined') return
  const req = indexedDB.open('gorodok', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('saves')
  req.onsuccess = () => {
    const db = req.result
    db.transaction('saves', 'readwrite').objectStore('saves').put(record, key)
    db.close()
  }
}
export function read(slot = 'resume') {
  try {
    const r = JSON.parse(localStorage.getItem('gorodok.1.' + slot))
    if (r?.version === 1 && zones.every((z) => Number.isFinite(r.clean[z])) && Array.isArray(r.pos)) {
      const h = initialLife()
      return migrateBag({ ...fresh(), ...r, life: { ...h, ...r.life, stock: { ...h.stock, ...r.life?.stock } } })
    }
  } catch {}
}
export function restoreSlots() {
  if (typeof indexedDB === 'undefined') return
  const req = indexedDB.open('gorodok', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('saves')
  req.onsuccess = () => {
    const db = req.result,
      all = db.transaction('saves').objectStore('saves').openCursor()
    all.onsuccess = () => {
      const c = all.result
      if (!c) return
      try {
        if (!localStorage.getItem(c.key)) localStorage.setItem(c.key, c.value)
      } catch {}
      c.continue()
    }
    db.close()
  }
}
