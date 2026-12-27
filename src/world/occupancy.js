import { addresses, buildings, hostFor, rooms } from './addresses.js'
import cast from '../data/schedules.json' with { type: 'json' }
import staff from '../data/staff.json' with { type: 'json' }

export const people = { ...cast, ...staff }

// The chapter and step already exist in every save. The code 302 denotes q3_2,
// before its dialogue has been completed. Free exploration releases all pins.
export const stage = (s) => (s.ended ? 800 : (s.chapter + 1) * 100 + s.step)
const firstScene = { maria: 100, ivan: 102, olga: 202, sergey: 302, sveta: 400, yuri: 401, elena: 602 }
const firstEntry = { home: 103, old: 301, bunker: 600 }
const evidence = { '09': 300, 10: 300, 11: 301, 12: 502, 13: 600, 14: 400, father: 601 }
export const accessible = (area, s) => stage(s) >= (firstEntry[area] || 0)
export const viewable = (art, s) => stage(s) >= (evidence[art] || 0)
export const introduced = (id, s) => !firstScene[id] || stage(s) > firstScene[id]

// Half-open shifts in local hours. A shift ending before its start spans midnight.
export const shifts = {
  old: [[18, 23]],
  bunker: [[9, 15]],
  shop: [[7, 21]],
  bakery: [[7, 18]],
  farm: [[6, 18]],
  greenhouse: [[7, 18]],
  school: [[8, 17]],
  cafeVillage: [[8, 22]],
  clinic: [[8, 18]],
  workshop: [
    [7, 13],
    [14, 19],
  ],
  clock: [[9, 17]],
  post: [[8, 18]],
  energy: [
    [7, 13],
    [15, 21],
  ],
  pharmacy: [[8, 21]],
  museum: [[9, 18]],
  library: [[8, 19]],
  cafe: [[7, 22]],
  cityMarket: [[6, 18]],
  cathedral: [[7, 20]],
  artisan: [[9, 19]],
  cityPost: [
    [8, 12],
    [13, 18],
  ],
  florist: [
    [9, 14],
    [15, 20],
  ],
  bookshop: [
    [10, 16],
    [17, 21],
  ],
  cityPharmacy: [[7, 23]],
  theater: [[12, 23]],
  cityHotel: [[15, 7]],
  archive: [[9, 18]],
  university: [[8, 19]],
  ivanHouse: [[21, 6]],
  ninaHouse: [[19, 6]],
  pavelHouse: [[21, 6]],
  yuriHouse: [[20, 6]],
  olgaHouse: [[20, 7]],
}
export const assignments = {}
for (const { id } of buildings) {
  const person = hostFor(id)
  if (person) (assignments[person] ??= []).push(id)
}
const cityWalks = {
  irina: [
    [7, 8],
    [12, 13],
    [18, 19],
  ],
  alina: [
    [8, 9],
    [14, 15],
    [20, 21],
  ],
  lev: [
    [9, 10],
    [16, 17],
    [21, 22],
  ],
  maksim: [
    [7, 9],
    [13, 15],
  ],
}
const within = (time, ranges) =>
  ranges?.some(([a, b]) => (a < b ? time >= a * 60 && time < b * 60 : time >= a * 60 || time < b * 60))

const street = (zoneId, x, z) => ({ area: 'village', zoneId, pos: [x, z], anim: 'Idle' })
const station = street('station', 0.85, 23.78)
const shore = street('lake', 28.2, 22.65)
const workshop = street('workshop', -20.77, 27.83)
const study = street('forest', 21.55, -26.39)
export const assembly = {
  maria: [0.96, -0.62],
  sergey: [-1.38, -0.49],
  elena: [-2.13, 0.35],
  ivan: [2.18, 0.76],
  olga: [-0.76, 1.43],
  pavel: [-1.91, 1.95],
  nina: [1.57, 1.95],
  sveta: [-0.22, 0.66],
  yuri: [2.41, 2.82],
  anya: [0.49, 2.52],
  boris: [-2.92, 1.79],
}
const square = Object.fromEntries(
  Object.entries(assembly).map(([id, [x, z]]) => [id, street('market', -24 + x, z)]),
)
const bunkerParty = { maria: street('forest', 27.42, -23.16), sergey: street('forest', 27.49, -25.27) }
const scenes = {
  100: { maria: station },
  101: { maria: station },
  102: { ivan: street('market', -21.65, -3.5) },
  200: { maria: shore },
  201: { maria: shore },
  202: { olga: street('library', 4.65, -26.95) },
  302: { sergey: study },
  400: { sveta: street('center', -25.35, -26.08) },
  401: { yuri: workshop },
  402: { maria: street('market', -23.1, -1.22) },
  // Maria is joining supper, so she cannot also be out on her walking route.
  403: { maria: null },
  500: { yuri: workshop },
  501: { sergey: study },
  600: bunkerParty,
  601: bunkerParty,
  602: { ...bunkerParty, elena: street('forest', 26.22, -24.15) },
  700: square,
  701: square,
  702: { maria: station },
}

// Single source of truth for rendering, picking, navigation, shift signs and parcels.
// A missing location is deliberate. No other resident fills a vacant shift.
export function whereabouts(id, s, time = s.time) {
  const now = stage(s)
  if (!people[id] || id === 'father' || id === 'aleksei' || now < firstScene[id]) return null
  if (Object.hasOwn(scenes[now] || {}, id)) return scenes[now][id]
  const area = assignments[id]?.find(
    (place) => (place !== 'bunker' || s.ended) && accessible(place, s) && within(time, shifts[place]),
  )
  if (area) return { area }
  if (within(time, cityWalks[id])) return { area: 'tomsk' }
  const route = cast[id]?.route
  if (!route) return null
  const stop = route.findLast((stop) => time >= stop.time) || route[0]
  return { area: 'village', ...stop }
}
export function hostAt(area, s, time = s.time) {
  const id = hostFor(area)
  return id && whereabouts(id, s, time)?.area === area ? id : null
}
export function nextShift(area, s) {
  let wait = Infinity
  for (const [hour] of shifts[area] || []) {
    const start = hour * 60
    // Add a day only when crossing midnight. Modulo can round a fractional
    // clock down to 19:59:59 when the intended shift starts at 20:00.
    if (hostAt(area, s, start)) wait = Math.min(wait, (start <= s.time ? start + 1440 : start) - s.time)
  }
  return Number.isFinite(wait) ? wait : null
}

export function reconcile(s) {
  // Old saves can contain the pharmacy's false introduction or a position
  // inside a locked investigation room. Keep the player's actual quest progress.
  s.known = [...new Set(s.known)].filter((id) => people[id] && id !== 'father' && introduced(id, s))
  for (const id in firstScene)
    if (!introduced(id, s)) {
      delete s.bonds[id]
      for (const key in s.flags) if (key.startsWith('met_' + id + '_')) delete s.flags[key]
    }
  s.album = s.album.filter((id) => viewable(id, s) && introduced(id, s))
  if (s.listeningAt && (s.listeningAt !== s.area || !hostAt(s.area, s))) s.listeningAt = ''
  if (!accessible(s.area, s)) {
    const door = addresses[s.area]
    s.area = rooms[door.id]
    s.pos = [...door.pos]
    s.yaw = (door.yaw ?? 0) - Math.PI
    s.heading = s.yaw + Math.PI
  }
  return s
}
