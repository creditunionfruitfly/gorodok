import * as T from 'three'
import { studyHosts } from './studyHosts.js'
import { hostAt, whereabouts, stage } from './occupancy.js'
import { S } from '../core/state.js'
import { addresses, venueArt, busLocations, hostFor } from './addresses.js'
import { villageDoors } from './villagePlan.js'
import { cityDoors } from './cityPlan.js'
import { createRoom } from './rooms.js'
import { lex } from '../narrative/story.js'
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
  const regions = {
    village: { group: base, nav: baseNav, all: local.all, items: local.items, spawn: [0, 25] },
  }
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
  for (const [id, p] of Object.entries(busLocations))
    if (id !== 'bus') station(regions.village, id, 'остановка', p, destinations[id], 'bus')
  function addDoors(r, defs) {
    for (const d of defs) {
      const e = {
        ...d,
        type: 'door',
        root: r.group,
        word: lex[d.word],
        art: venueArt[d.id],
        name: { ru: d.ru, en: d.en },
        height: d.at[1],
      }
      r.all.push(e)
      r.items[d.id] = e
    }
  }
  addDoors(regions.village, villageDoors)
  const routes = {
    irina: [
      [-1, 17],
      [3, -10],
      [14.4, -13.6],
    ],
    alina: [
      [-12, 0],
      [-14, -12],
      [1.5, 17],
    ],
    lev: [
      [14, -8],
      [10.21, 0],
      [-12, 2],
    ],
    maksim: [
      [13.8, -14],
      [-5, 4],
      [3.1, 15],
    ],
  }
  function walkers(r) {
    for (const [id, coords] of Object.entries(routes)) {
      const a = actors[id]
      const route = coords.map((pt) => r.nav.openAt(pt))
      const e = {
        id,
        type: 'npc',
        name: a.name,
        root: a.root,
        play: (...args) => a.play(...args),
        height: a.height,
        eyeHeight: a.eyeHeight,
        route,
        pos: route[0],
      }
      r.all.push(e)
      r.items[id] = e
    }
  }
  function cityLife(dt, snap = false) {
    const r = regions.tomsk
    for (const [i, id] of Object.keys(routes).entries()) {
      const e = r.items[id],
        seg = (Math.floor(S.time / 40) + i) % e.route.length
      if (whereabouts(id, S)?.area !== 'tomsk') {
        e.root.visible = false
        continue
      }
      if (snap || !e.root.visible || e.seg !== seg) {
        e.seg = seg
        if (snap || !e.root.visible) e.pos = e.route[(seg + 2) % 3].slice()
        e.path = r.nav.path(e.pos, e.route[seg])
      }
      const next = e.path[0]
      if (next) {
        const h = angle(e.pos, next),
          d = Math.min(dt * 1.15, dist(e.pos, next))
        e.pos = [e.pos[0] + d * Math.sin(h), e.pos[1] + d * Math.cos(h)]
        if (dist(e.pos, next) < 0.02) e.path.shift()
        e.root.rotation.y = h
      } else if (dist(S.pos, e.pos) < 4) e.root.rotation.y = angle(e.pos, S.pos)
      e.play(next ? 'Walk' : 'Idle')
      e.root.visible = true
      e.root.position.set(e.pos[0], 0, e.pos[1])
    }
  }
  function ensure(id) {
    // Campus labels change after the relevant documents are unlocked.
    const reveal = id === 'archive' ? stage(S) >= 303 : id === 'university' && stage(S) >= 304
    if (regions[id]?.reveal !== undefined && regions[id].reveal !== reveal) {
      const group = regions[id].group
      group.removeFromParent()
      group.traverse((obj) => {
        obj.geometry?.dispose()
        obj.material?.map?.dispose()
        obj.material?.dispose()
      })
      delete regions[id]
    }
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
      addDoors(r, cityDoors)
      walkers(r)
    } else {
      const data =
        id === 'home'
          ? createCottage(T, group)
          : ['archive', 'university'].includes(id)
            ? createCampus(T, group, id, reveal)
            : ['museum', 'library', 'old', 'bunker'].includes(id)
              ? createInvestigation(T, group, id)
              : createRoom(T, group, addresses[id])
      const { boxes, spawn, items, update } = data
      if (['archive', 'university'].includes(id)) r.reveal = reveal
      if (data.supper) r.supper = data.supper
      if (studyHosts[id]) items.push(studyHosts[id])
      Object.assign(r, {
        boxes,
        spawn,
        nav: navigation(boxes, true),
        update,
        hasDishes: () => S.life.dirty > 0,
      })
      for (const obj of items) {
        const e = { ...obj, area: id, root: group, type: 'fixture', word: lex[obj.word], height: obj.at[1] }
        if (e.id === 'exit') e.name = { ru: 'Вы́ход', en: 'Exit' }
        if (e.id === 'host') {
          e.person = hostFor(id)
          const a = actors[e.person]
          e.name = a.name
          e.root = a.root
          e.play = (...args) => a.play(...args)
          r.station = e
          r.barrier = { x: e.at[0], z: e.at[2], w: 0.54, d: 0.47 }
          continue
        }
        if (!e.word) throw Error('Missing word ' + id + ' ' + obj.word)
        r.items[e.id] = e
        r.all.push(e)
      }
    }
    return r
  }
  function removeHost(r) {
    r.station.root.visible = false
    r.all.splice(r.all.indexOf(r.station), 1)
    delete r.items.host
    r.boxes.splice(r.boxes.indexOf(r.barrier), 1)
    r.nav = navigation(r.boxes, true)
  }
  function syncHost(id) {
    const r = regions[id]
    if (!r.station) return
    const here = hostAt(id, S)
    if (here === (r.items.host?.person ?? null)) return
    if (here) {
      const e = r.station
      r.items.host = e
      r.all.push(e)
      r.boxes.push(r.barrier)
      e.root.visible = true
      e.root.position.set(e.at[0], 0, e.at[2])
      e.root.rotation.y = 0
      e.play('Idle')
      r.nav = navigation(r.boxes, true)
    } else {
      removeHost(r)
      if (S.listeningAt === id) S.listeningAt = ''
    }
  }
  let lastRoom
  function show(id) {
    if (lastRoom?.items.host) removeHost(lastRoom)
    const r = (lastRoom = ensure(id))
    for (const z in regions) regions[z].group.visible = z === id
    for (const a of Object.values(actors)) a.root.visible = a.id === 'aleksei'
    actors.aleksei.setIndoor?.(!!rooms[id])
    if (id === 'tomsk') cityLife(0, true)
    syncHost(id)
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
      if (!e.root.visible) continue
      if (e.area === 'home' && e.id === 'dishes' && !r.hasDishes()) continue
      const target = e.at && e.type !== 'door' ? [e.at[0], e.at[2]] : e.pos
      const d = dist(S.pos, target)
      if (d > (e.at ? 2.4 : 2.6) || !r.nav.clear(S.pos, e.pos)) continue
      const sight = Math.cos(angle(S.pos, target) - S.yaw - Math.PI)
      if (e.at && e.type !== 'door' && sight < 0.42) continue
      const value = d - 1.28 * sight - (e === g ? 0.72 : 0)
      if (value < score) {
        nearest = e
        score = value
      }
    }
    return nearest
  }
  return { show, current, ensure, goal, nearest, cityLife, syncHost }
}
