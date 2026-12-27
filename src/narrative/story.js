import { S, tick, emit, collect, save, allowed, zones, learn, mastery } from '../core/state.js'
import { addresses, rooms } from '../world/addresses.js'
import { receive, needs } from '../core/bag.js'
import { outdoorReward } from '../core/life.js'
import chapters from '../data/chapters.json'
import cast from '../data/schedules.json'
import districts from '../data/zones.json'
import words from '../data/vocab.json'
export { chapters, cast, districts, words }
export const scripts = Object.fromEntries(
  Object.entries(import.meta.glob('../data/dialogue/*.json', { eager: true, import: 'default' })).map(
    ([k, v]) => [k.split('/').pop().split('.')[0], v],
  ),
)
export const lex = Object.fromEntries(
  words.flatMap((w) => [
    [w.plain, w],
    [w.wordId, w],
  ]),
)
export const chapter = () => chapters[S.chapter]
export const step = () => (S.ended ? null : chapter().steps[S.step])
function distPoint([x, z], [a, b]) {
  return Math.hypot(x - a, z - b)
}
export const center = (z) =>
  z === 'library' ? [0, -24] : z === 'bunker' ? [29, -24] : [districts[z].center[0], districts[z].center[2]]
export function currentDistrict() {
  if (S.area === 'tomsk' || S.area === 'home') return S.area
  if (rooms[S.area] === 'tomsk') return 'tomsk'
  if (addresses[S.area])
    return (
      {
        bakery: 'market',
        cafeVillage: 'market',
        post: 'lane',
        school: 'lane',
        clinic: 'lane',
        pharmacy: 'lane',
        greenhouse: 'forest',
        farm: 'market',
        workshop: 'workshop',
        clock: 'station',
      }[S.area] || district(addresses[S.area].pos)
    )
  return (
    {
      archive: 'tomsk',
      university: 'tomsk',
      museum: 'park',
      old: 'forest',
      library: 'park',
      bunker: 'forest',
    }[S.area] || district(S.pos)
  )
}
export function district(pos) {
  return zones.reduce((a, b) => (distPoint(pos, center(a)) < distPoint(pos, center(b)) ? a : b))
}
export function advance(key, choice) {
  const cur = step()
  if (!cur || key !== cur.key || !allowed(choice?.gate)) return false
  if (needs[key] && S.bag.used[key] !== needs[key]) return false
  S.flags[cur.key] = true
  const gifts = receive(S, key)
  if (gifts.length) emit('gifts', gifts)
  if (choice) S.flags[choice.flag] = true
  collect(cur.art)
  S.money += 5
  S.step++
  if (S.step >= chapter().steps.length) {
    if (S.chapter === 6) {
      S.ended = true
      S.step--
      emit('finale')
    } else {
      S.step = 0
      S.chapter++
      collect(chapter().art)
      // Both the lake invitation and the campaign supper lead into the next morning.
      if (key === 'q1_4' || key === 'q4_3') {
        tick(1920 - S.time)
        S.life.energy = 100
        save('morning')
      }
      emit('chapter')
    }
  }
  save()
  return true
}
export function syllabus(zone, limit = 6) {
  const now = (S.day - 1) * 1440 + S.time
  const score = (w) => {
    const k = S.words[w.wordId]
    return !k ? 200 + w.level : k.due > now ? 500 : mastery(k) * 20 + k.heard
  }
  return words
    .filter((w) => w.level <= S.chapter + 1 && w.zoneId === zone)
    .sort((a, b) => score(a) - score(b))
    .slice(0, limit)
}
export function completeChore(entity, word) {
  if (S.done[entity.id]) return false
  S.done[entity.id] = true
  S.money += outdoorReward(S.life)
  S.chores++
  S.clean[entity.zone] = Math.min(100, S.clean[entity.zone] + 25)
  learn(word.wordId, true)
  emit('restored', entity)
  save()
  return true
}
