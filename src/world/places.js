import * as T from 'three'
import { S } from '../core/state.js'
import { lex, step } from '../narrative/story.js'
import { navigation, dist, angle } from './paths.js'
import { createCottage } from './cottage.js'
import { createTomsk } from './tomsk.js'
import { createInvestigation } from './investigation.js'
import { createCampus } from './campus.js'
import { createCoach } from './coach.js'
import { destinations, rooms, objective, access } from './routes.js'
function post(group, [x, z], kind = 'bus') {
  const color = kind === 'bus' ? 0x275e94 : 0x2b6863
  const stem = new T.Mesh(
    new T.CylinderGeometry(0.034, 0.04, 1.77, 12),
    new T.MeshLambertMaterial({ color: 0x364355 }),
  )
  stem.position.set(x, 0.89, z)
  group.add(stem)
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = kind === 'bus' ? '#215285' : '#245350'
  ctx.fillRect(0, 0, 256, 256)
  ctx.strokeStyle = '#fff5de'
  ctx.lineWidth = 10
  ctx.strokeRect(10, 10, 236, 236)
  ctx.fillStyle = '#fff5de'
  ctx.font = 'bold 77px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText({ bus: 'А', archive: 'Ф. 7', university: 'ТГУ', cafe: '☕', cityMarket: '₽' }[kind], 128, 121)
  ctx.font = 'bold 39px sans-serif'
  ctx.fillText(
    { bus: '№ 17', archive: 'АРХИВ', university: 'ВХОД', cafe: 'КАФЕ', cityMarket: 'РЫНОК' }[kind],
    128,
    193,
  )
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const sign = new T.Mesh(new T.BoxGeometry(0.68, 0.68, 0.1), new T.MeshLambertMaterial({ map }))
  sign.position.set(x, 1.88, z)
  group.add(sign)
  return stem
}
export function createPlaces(scene, base, local, baseNav, actors) {
  const regions = { village: { group: base, nav: baseNav, all: local.all, items: local.items, spawn: [0, 25] } }
  const station = (r, id, word, pos, label, kind) => {
    const p = r.nav.openAt(pos, 0.49)
    const root = post(r.group, p, kind)
    const e = {
      type: 'stop',
      root,
      id,
      pos: p,
      height: 2.29,
      word: lex[word],
      name: { ru: label[0], en: label[1] },
    }
    r.items[id] = e
    r.all.push(e)
  }
  for (const [id, p] of Object.entries({ marketBus: [-21.5, 2.5], lakeBus: [21, 21.5], plantBus: [-26.8, -21.4] }))
    station(regions.village, id, 'остановка', p, destinations[id], 'bus')
  function ensure(id) {
    if (regions[id]) return regions[id]
    const group = new T.Group()
    group.name = id
    group.visible = false
    scene.add(group)
    const r = (regions[id] = { group, items: {}, all: [] })
    if (id === 'coach') {
      Object.assign(r, createCoach(T, group))
      return r
    }
    if (id === 'tomsk') {
      const { boxes, update, scan, stops } = createTomsk(T, group)
      Object.assign(r, { nav: navigation(boxes), update, scan, spawn: [0, 18] })
      station(r, 'tomskBus', 'автовокзал', stops.bus, destinations.tomskBus, 'bus')
      station(r, 'archive', 'архив', stops.archive, ['Архи́в', 'Archive'], 'archive')
      station(r, 'university', 'университет', stops.university, ['Университе́т', 'University'], 'university')
      station(r, 'cafe', 'кафе', stops.cafe, ['Кафе́', 'Café'], 'cafe')
      station(r, 'cityMarket', 'рынок', stops.market, ['Ры́нок', 'Market'], 'cityMarket')
    } else {
      const factory = id === 'home' ? createCottage : rooms[id] === 'tomsk' ? createCampus : createInvestigation
      const { boxes, spawn, items, update } = factory(T, group, id)
      Object.assign(r, { spawn, nav: navigation(boxes, true), update })
      for (const obj of items) {
        const e = { ...obj, area: id, root: group, type: 'fixture', word: lex[obj.word], height: obj.at[1] }
        if (e.id === 'exit') e.name = { ru: 'Вы́ход', en: 'Exit' }
        r.items[e.id] = e
        r.all.push(e)
      }
    }
    return r
  }
  function show(id) {
    const r = ensure(id)
    for (const z in regions) regions[z].group.visible = z === id
    for (const a of Object.values(actors)) a.root.visible = a.id === 'aleksei' || id === 'village'
    actors.aleksei.setIndoor?.(id === 'home')
    return r
  }
  const current = () => ensure(S.area)
  const goal = () => {
    const obj = objective()
    if (!obj.id) return null
    if (obj.area === S.area && S.area === 'village') return local.goal()
    return current().items[access(S.area, obj.area, obj.id)]
  }
  function nearest() {
    if (S.area === 'village') return local.nearest()
    const r = current(),
      g = goal()
    let nearest,
      score = Infinity
    for (const e of r.all) {
      const target = e.at ? [e.at[0], e.at[2]] : e.pos
      const d = dist(S.pos, target)
      if (d > (e.at ? 2.4 : 2.6) || !r.nav.clear(S.pos, e.pos)) continue
      const sight = Math.cos(angle(S.pos, target) - S.yaw - Math.PI)
      if (e.at && sight < 0.24) continue
      const value = d - 1.28 * sight - (e === g ? 0.72 : 0)
      if (value < score) {
        nearest = e
        score = value
      }
    }
    return nearest
  }
  return { show, current, ensure, goal, nearest }
}
