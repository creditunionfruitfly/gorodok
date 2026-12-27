import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createServer } from 'vite'
import chapters from '../src/data/chapters.json' with { type: 'json' }
import { fresh, tick, S } from '../src/core/state.js'
import { addresses, buildings, hostFor, listening, rooms } from '../src/world/addresses.js'
import {
  accessible,
  hostAt,
  introduced,
  nextShift,
  people,
  reconcile,
  shifts,
  stage,
  viewable,
  whereabouts,
} from '../src/world/occupancy.js'
import { pickInside } from '../src/world/indoor.js'
import { dist } from '../src/world/paths.js'
import { studyHosts } from '../src/world/studyHosts.js'

// Build progress from the playable sequence, including choices made in older saves
// that have no reliable "known" list. The current step has not been completed yet.
const campaign = new Map()
const flags = {}
for (const [chapter, c] of chapters.entries()) {
  for (const [step, q] of c.steps.entries()) {
    campaign.set((chapter + 1) * 100 + step, { ...fresh(), chapter, step, flags: { ...flags } })
    flags[q.key] = true
  }
}
campaign.set(800, { ...campaign.get(702), flags, ended: true })
const free = campaign.get(800)
const boundaries = Array.from({ length: 24 }, (_, hour) => [hour * 60, hour * 60 + 59]).flat()
const introductions = { maria: 100, ivan: 102, olga: 202, sergey: 302, sveta: 400, yuri: 401, elena: 602 }
const crowd = ['maria', 'sergey', 'elena', 'ivan', 'olga', 'pavel', 'nina', 'sveta', 'yuri', 'anya', 'boris']

test('Every campaign step has one location per person, including both sides of each shift change', () => {
  for (const [code, s] of campaign) {
    assert.equal(stage(s), code)
    const q = s.ended ? null : chapters[s.chapter].steps[s.step]
    if (q?.room) assert.ok(accessible(q.room, s), q.key)
    for (const [id, at] of Object.entries(introductions)) assert.equal(introduced(id, s), code > at, id)
    for (const time of boundaries) {
      const indoors = new Map()
      for (const { id: room } of buildings) {
        const person = hostAt(room, s, time)
        if (!person) continue
        assert.ok(people[person] && introduced(person, s), room)
        assert.equal(hostFor(room), person)
        assert.equal(indoors.has(person), false, person + ' in ' + indoors.get(person) + ' and ' + room)
        indoors.set(person, room)
      }
      for (const id of Object.keys(people)) {
        const location = whereabouts(id, s, time)
        const message = [code, time, id].join(' ')
        if (
          id === 'aleksei' ||
          id === 'father' ||
          code < introductions[id] ||
          (code === 403 && id === 'maria')
        )
          assert.equal(location, null, message)
        assert.equal(indoors.get(id), rooms[location?.area] ? location.area : undefined, message)
        if (q?.target === id && !q.room) {
          assert.equal(location?.area, 'village', message)
          assert.ok(location.pos.every(Number.isFinite), message)
        }
      }
    }
  }
})

test('Story meetings stay by the correct landmarks day and night until their scene ends', () => {
  function check(code, id, zone, center) {
    const s = campaign.get(code)
    const spot = whereabouts(id, s)
    assert.equal(spot.area, 'village')
    assert.equal(spot.zoneId, zone)
    assert.ok(dist(spot.pos, center) < 4.25, id + ' ' + code)
    for (const time of boundaries) assert.deepEqual(whereabouts(id, s, time), spot)
    return spot.pos
  }
  for (const code of [100, 101, 702]) check(code, 'maria', 'station', [0, 25])
  check(102, 'ivan', 'market', addresses.shop.pos)
  for (const code of [200, 201]) check(code, 'maria', 'lake', [29, 24])
  check(202, 'olga', 'library', addresses.library.pos)
  for (const code of [302, 501]) check(code, 'sergey', 'forest', addresses.old.pos)
  check(400, 'sveta', 'center', addresses.energy.pos)
  for (const code of [401, 500]) check(code, 'yuri', 'workshop', addresses.workshop.pos)
  check(402, 'maria', 'market', [-24, 0])
  for (const code of [600, 601, 602]) {
    for (const id of ['maria', 'sergey']) check(code, id, 'forest', addresses.bunker.pos)
  }
  check(602, 'elena', 'forest', addresses.bunker.pos)
  for (const code of [700, 701]) {
    const spots = crowd.map((id) => check(code, id, 'market', [-24, 0]))
    for (const [i, pos] of spots.entries())
      for (const other of spots.slice(i + 1)) assert.ok(dist(pos, other) > 0.55)
  }
  assert.equal(hostAt('energy', campaign.get(702), 600), 'sveta')
  assert.equal(whereabouts('maria', free, 720).zoneId, 'lake')
})

test('Every staffed room has a real shift. Houses and jobs alternate without double bookings', () => {
  const names = new Set()
  for (const { id, kind } of buildings) {
    if (id === 'home') continue
    const person = hostFor(id)
    assert.ok(people[person] && shifts[id]?.length, id)
    if (!addresses[id].npc) {
      assert.equal(names.has(person), false, person + ' assigned two jobs')
      names.add(person)
    }
    for (const [start, end] of shifts[id]) {
      assert.equal(hostAt(id, free, (start * 60 + 1439) % 1440), null, id)
      assert.equal(hostAt(id, free, start * 60), person, id)
      assert.equal(hostAt(id, free, end * 60 - 1), person, id)
      assert.equal(hostAt(id, free, end * 60), null, id)
    }
  }
  assert.equal(hostAt('clinic', free, 600), 'viktor')
  assert.equal(hostAt('energy', free, 600), 'sveta')
  assert.equal(hostAt('pharmacy', campaign.get(100), 600), 'lydia')
  assert.equal(hostAt('shop', campaign.get(100), 600), 'galina')
  assert.equal(hostAt('bakery', free, 600), 'ivan')
  assert.equal(hostAt('ivanHouse', free, 0), 'ivan')
  for (const [who, room, hour] of [
    ['irina', 'cityPost', 12],
    ['alina', 'florist', 14],
    ['lev', 'bookshop', 16],
    ['maksim', 'cityHotel', 7],
  ]) {
    assert.equal(whereabouts(who, free, hour * 60 - 1).area, room)
    assert.equal(whereabouts(who, free, hour * 60).area, 'tomsk')
    assert.equal(hostAt(room, free, hour * 60), null)
  }
})

test('Waiting accounts for lunch, overnight shifts and people reserved by the story', () => {
  assert.equal(nextShift('workshop', { ...free, time: 13 * 60 + 10 }), 50)
  assert.equal(nextShift('bakery', { ...free, time: 23 * 60 + 59 }), 421)
  assert.equal(nextShift('cityHotel', { ...free, time: 7 * 60 }), 480)
  assert.equal(nextShift('energy', { ...free, time: 14 * 60 + 30 }), 30)
  for (const code of [100, 102, 700, 701]) assert.equal(nextShift('bakery', campaign.get(code)), null)
  assert.equal(nextShift('energy', campaign.get(400)), null)
  assert.equal(nextShift('school', campaign.get(202)), null)
  for (const code of [600, 601, 602, 700, 701, 702])
    assert.equal(nextShift('bunker', campaign.get(code)), null)
  assert.equal(nextShift('bunker', { ...free, time: 480 }), 60)
  assert.equal(hostAt('old', campaign.get(302), 1200), null)
  assert.equal(hostAt('old', campaign.get(303), 1200), 'sergey')
  assert.equal(hostAt('old', campaign.get(501), 1200), null)
  assert.equal(hostAt('old', campaign.get(600), 1200), null)
})

test('Waiting on a fractional clock reaches the start of every shift', () => {
  for (const area in shifts) {
    for (const time of [0.129, 548.11233333, 754.45, 1081.34, 1420.128]) {
      Object.assign(S, fresh(), { ended: true, time })
      if (hostAt(area, S)) continue
      tick(nextShift(area, S))
      assert.equal(hostAt(area, S), hostFor(area), area + ' ' + time)
    }
  }
})

test('A locked interior in an old save returns Aleksei to the right door without changing progress', () => {
  for (const [area, key] of [
    ['home', 'q1_2'],
    ['old', 'q3_0'],
    ['bunker', 'q5_3'],
  ]) {
    const door = addresses[area]
    for (const s of campaign.values()) {
      const open = !!s.flags[key]
      assert.equal(accessible(area, s), open)
      const saved = reconcile({ ...s, area, pos: [0, 1.4] })
      assert.equal(stage(saved), stage(s))
      assert.deepEqual(saved.flags, s.flags)
      assert.equal(saved.area, open ? area : rooms[area])
      assert.deepEqual(saved.pos, open ? [0, 1.4] : door.pos)
      if (!open) {
        assert.equal(saved.heading, door.yaw)
        assert.equal(saved.yaw, door.yaw - Math.PI)
      }
    }
  }
})

test('Save reconciliation keeps legitimate contacts and evidence, and clears stale listening tasks', () => {
  const photos = { '09': 300, 10: 300, 11: 301, 12: 502, 13: 600, 14: 400, father: 601 }
  const names = Object.keys(introductions)
  for (const [code, s] of campaign) {
    const known = ['pavel', 'viktor', ...names, 'pavel', 'father', 'missing']
    const album = ['town', 'aleksei', ...names, ...Object.keys(photos)]
    const bonds = { maria: 3, nina: 1 }
    const saved = reconcile({
      ...s,
      known,
      album,
      bonds,
      flags: { ...s.flags, met_maria_1: true, met_nina_1: true },
    })
    assert.equal(saved.bonds.maria, code > 100 ? 3 : undefined)
    assert.equal(saved.flags.met_maria_1, code > 100 ? true : undefined)
    assert.equal(saved.bonds.nina, 1)
    assert.equal(saved.flags.met_nina_1, true)
    const contacts = names.filter((id) => code > introductions[id])
    assert.deepEqual(saved.known, ['pavel', 'viktor', ...contacts])
    for (const [id, at] of Object.entries(photos)) assert.equal(viewable(id, s), code >= at)
    assert.deepEqual(saved.album, [
      'town',
      'aleksei',
      ...contacts,
      ...Object.keys(photos).filter((id) => code >= photos[id]),
    ])
    assert.deepEqual(reconcile(structuredClone(saved)), saved)
  }
  const atSchool = { ...free, area: 'school', listeningAt: 'school', time: 600 }
  assert.equal(reconcile({ ...atSchool }).listeningAt, 'school')
  assert.equal(reconcile({ ...atSchool, time: 0 }).listeningAt, '')
  assert.equal(reconcile({ ...atSchool, area: 'shop' }).listeningAt, '')
})

test('Quest directions, shift changes and study rooms use the same live occupants', async (t) => {
  // Resolve the game's JSON and dialogue glob imports with Vite, without a network listener.
  const vite = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true },
    appType: 'custom',
    configFile: false,
  })
  t.after(() => vite.close())
  const { access, objective } = await vite.ssrLoadModule('/src/world/routes.js')
  const { createPlaces } = await vite.ssrLoadModule('/src/world/places.js')
  const { S } = await vite.ssrLoadModule('/src/core/state.js')
  for (const s of campaign.values()) {
    Object.assign(S, s)
    const { area, id } = objective()
    if (s.ended) {
      assert.equal(id, undefined)
      continue
    }
    assert.ok(accessible(area, s))
    assert.equal(access(area, area, id), id)
    if (rooms[area]) assert.equal(access(rooms[area], area, id), area)
    if (people[id]) assert.equal(whereabouts(id, s).area, area)
    assert.equal(access('clinic', area, id), 'exit')
    if (rooms[area] === 'tomsk') assert.equal(access('village', area, id), 'bus')
    else assert.equal(access('tomsk', area, id), 'tomskBus')
  }

  // Only bus sign lettering, texture fetches and character rigs need stand-ins.
  const actors = Object.fromEntries(
    Object.entries(people).map(([id, p]) => [id, { id, name: p.name, root: new T.Group(), play() {} }]),
  )
  const noop = () => {}
  const context = { fillRect: noop, strokeRect: noop, fillText: noop }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  let places
  try {
    places = createPlaces(new T.Group(), new T.Group(), { items: {}, all: [] }, { openAt: (p) => p }, actors)
  } finally {
    delete globalThis.document
  }
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  // Visit the original conflict locations in sequence. A cached room must
  // release its occupant when the chapter pins them somewhere else.
  for (const [code, area, expected] of [
    [100, 'pharmacy', 'lydia'],
    [100, 'shop', 'galina'],
    [100, 'clinic', 'viktor'],
    [100, 'bakery', null],
    [103, 'bakery', 'ivan'],
    [400, 'energy', null],
    [401, 'energy', 'sveta'],
    [401, 'clinic', 'viktor'],
    [700, 'energy', null],
    [702, 'energy', 'sveta'],
  ]) {
    Object.assign(S, campaign.get(code), { area, time: 600 })
    const room = places.show(area)
    assert.equal(room.items.host?.person ?? null, expected, area)
    const visible = Object.keys(actors).filter((id) => id !== 'aleksei' && actors[id].root.visible)
    assert.deepEqual(visible, expected ? [expected] : [], area)
    if (expected) {
      const location = whereabouts(expected, S)
      assert.equal(access('village', location.area, 'host'), area)
      assert.equal(access(area, location.area, 'host'), 'host')
    }
  }
  for (const area of Object.keys(studyHosts)) {
    Object.assign(S, free, { area, time: shifts[area][0][0] * 60 })
    const room = places.show(area)
    const { group, items, boxes, nav, all, spawn } = room
    const host = items.host
    assert.equal(host.person, studyHosts[area].person)
    assert.equal(host.person, hostAt(area, S))
    assert.equal(host.root.visible, true)
    const [x, , z] = host.at
    assert.ok(boxes.some((b) => b.x === x && b.z === z && b.w === 0.54 && b.d === 0.47))
    assert.ok(nav.blocked([x, z]))
    for (const target of all) {
      assert.ok(!nav.blocked(target.pos, 0.36), target.id)
      assert.ok(nav.path(spawn, target.pos).length, target.id)
      for (const from of all)
        assert.ok(nav.path(from.pos, target.pos).length, area + ' ' + from.id + ' to ' + target.id)
    }
    const object = all.find((e) => e.word.plain === listening[area])
    assert.ok(object && !['model', 'folders', 'plans', 'verify'].includes(object.id), area)
    group.updateMatrixWorld(true)
    const eye = new T.Vector3(object.pos[0], 1.62, object.pos[1])
    const ray = new T.Raycaster(eye, new T.Vector3(...object.at).sub(eye).normalize())
    assert.equal(pickInside(ray, room, actors.aleksei.root)?.id, object.id)
    S.listeningAt = area
    S.time = shifts[area][0][1] * 60
    places.syncHost(area)
    assert.equal(host.root.visible, false)
    assert.equal(items.host, undefined)
    assert.equal(all.includes(host), false)
    assert.ok(!room.nav.blocked([x, z], 0.4))
    assert.equal(S.listeningAt, '')
    S.time = shifts[area][0][0] * 60
    places.syncHost(area)
    places.syncHost(area)
    assert.equal(all.filter((e) => e.id === 'host').length, 1)
    assert.equal(items.host.person, host.person)
    assert.ok(room.nav.blocked([x, z]))
  }
})
