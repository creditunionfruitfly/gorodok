import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { createVillage } from '../src/world/village.js'
import { lanes, villageDoors } from '../src/world/villagePlan.js'
import { dist, navigation } from '../src/world/paths.js'
import { busLocations } from '../src/world/addresses.js'
import { placement, villageFurniture, streetDistance, footprint, doorClearance } from '../src/world/placement.js'
import { zones } from '../src/core/state.js'

const data = (name) => JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const words = new Set(data('vocab').map((w) => w.plain)),
  districts = data('zones')
const center = (id) => {
  const [x, , z] = districts[id].center
  return [x, z]
}

// Instantiate the same geometry and collision volumes as the game. No GPU needed.
function buildVillage() {
  const doc = globalThis.document,
    load = T.TextureLoader.prototype.load
  try {
    const noop = () => {}
    const ctx = {
      save: noop,
      restore: noop,
      translate: noop,
      scale: noop,
      fillRect: noop,
      strokeRect: noop,
      fillText: noop,
      createRadialGradient: () => ({ addColorStop: noop }),
    }
    globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
    T.TextureLoader.prototype.load = () => new T.Texture()
    const village = createVillage(T, new T.Group())
    return { ...village, nav: navigation(village.boxes) }
  } finally {
    if (doc === undefined) delete globalThis.document
    else globalThis.document = doc
    T.TextureLoader.prototype.load = load
  }
}
const { nav, scan } = buildVillage()

test('Seven streets have unobstructed carriageways and every village building faces a street', () => {
  assert.equal(lanes.x.length, 4)
  assert.equal(lanes.z.length, 3)
  for (const x of lanes.x) assert.ok(nav.clear([x, -25], [x, 25], 1.96), 'street x=' + x)
  for (const z of lanes.z) assert.ok(nav.clear([-56, z], [28.5, z], 1.96), 'street z=' + z)
  assert.equal(new Set(villageDoors.map((d) => d.id)).size, 22)
  for (const {
    id,
    at: [x, y, z],
    word,
    yaw,
    street,
    pos,
  } of villageDoors) {
    assert.ok(words.has(word), id + ' needs vocabulary')
    const dx = Math.round(Math.sin(yaw)),
      dz = Math.round(Math.cos(yaw))
    assert.equal(Math.abs(dx) + Math.abs(dz), 1, id)
    assert.ok(dx ? lanes.x.includes(street[0]) : lanes.z.includes(street[1]), id + ' missing street')
    const length = dist(street, [x, z])
    assert.ok(dist([x + dx * length, z + dz * length], street) < 0.01, id + ' faces away from street')
    assert.ok(dist(pos, [x, z]) > 1.6 && dist(pos, [x, z]) < length, id + ' approach')
    assert.ok(nav.clear(street, pos, 1.5), id + ' three-metre path')
    const origin = new T.Vector3(pos[0], 1.56, pos[1])
    const target = new T.Vector3(x, y, z)
    const hit = scan(new T.Ray(origin, target.clone().sub(origin).normalize()))
    assert.ok(hit && Math.abs(hit.distance - target.distanceTo(origin)) < 0.65, id + ' blocked door target')
  }
})

test('Every village door connects to every other one, both new blocks and all outdoor quest landmarks', () => {
  const sites = [
    [0, 25],
    [18, -28],
    [-24, 0],
    [29, 24],
    [-43, 32],
    [-43, -24.5],
    [-44, 1.56],
    [-45, 24.7],
    ...Object.values(busLocations),
  ]
  for (const p of sites) {
    assert.ok(!nav.blocked(p, 0.48), String(p))
    assert.ok(nav.path([0, 25], p).length > 0, 'landmark ' + p)
  }
  for (const a of villageDoors) {
    assert.ok(nav.path([0, 25], a.pos).length > 0, 'station to ' + a.id)
    for (const b of villageDoors) {
      if (a === b) continue
      const route = nav.path(a.pos, b.pos)
      assert.ok(route.length, a.id + ' to ' + b.id)
      assert.deepEqual(route.at(-1), b.pos)
      for (const [i, p] of route.entries())
        assert.ok(nav.clear(i ? route[i - 1] : a.pos, p, 0.3), a.id + ' to ' + b.id)
    }
  }
})

test('Benches and chores are reachable and clear of buildings, door paths, roads and one another', () => {
  const place = placement(nav),
    placed = []
  for (const [id, type, , anchor, shape] of villageFurniture(zones, center, [
    'бутылка',
    'банка',
    'газета',
    'стекло',
    'огрызок',
  ])) {
    const litter = type === 'sort'
    const p = litter ? nav.openAt(anchor, 0.48) : place(anchor, shape)
    const radius = litter ? 0.21 : footprint(shape)
    assert.ok(nav.path([0, 25], p).length > 0, id + ' blocked')
    assert.ok(!nav.blocked(p, radius + 0.25), id + ' too close to building')
    if (!litter) assert.ok(streetDistance(p) >= 1.9 + radius, id + ' in carriageway')
    for (const door of villageDoors)
      assert.ok(doorClearance(p, door) >= 1.5 + radius, id + ' in front of ' + door.id)
    for (const other of placed)
      assert.ok(dist(p, other.p) >= radius + other.radius + 0.15, id + ' overlaps ' + other.id)
    for (const [stop, point] of Object.entries(busLocations))
      assert.ok(dist(p, point) >= radius + 0.51, id + ' by ' + stop)
    placed.push({ id, p, radius })
  }
  assert.equal(placed.length, 54)
})
