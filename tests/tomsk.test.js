import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three'
import { createTomsk } from '../src/world/tomsk.js'
import { cityDoors } from '../src/world/cityPlan.js'
import { navigation, dist } from '../src/world/paths.js'

const words = new Set(JSON.parse(readFileSync('src/data/vocab.json')).map((w) => w.plain))

function cityScene(t) {
  // Build the actual city, including its sign geometry, without a DOM or a GPU.
  const doc = globalThis.document
  const load = T.TextureLoader.prototype.load
  const noop = () => {}
  const ctx = {
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
    createRadialGradient: () => ({ addColorStop: noop }),
  }
  globalThis.document = {
    createElement(type) {
      assert.equal(type, 'canvas')
      return { getContext: () => ctx }
    },
  }
  T.TextureLoader.prototype.load = () => new T.Texture()
  t.after(() => {
    T.TextureLoader.prototype.load = load
    if (doc === undefined) delete globalThis.document
    else globalThis.document = doc
  })
  const scene = new T.Group()
  const city = createTomsk(T, scene)
  return { ...city, scene, nav: navigation(city.boxes) }
}

test('Each Tomsk building has one street-facing door, a three-metre approach and a visible target', (t) => {
  const { boxes, nav, scan } = cityScene(t)
  // Building footprints, unlike street furniture and the two river barriers,
  // all span at least six metres in both directions on the landward side.
  const footprints = boxes.filter((b) => b.x > -30 && b.w >= 6 && b.d >= 6)
  assert.equal(footprints.length, cityDoors.length)
  assert.equal(cityDoors.length, 12)
  assert.equal(new Set(cityDoors.map((d) => d.id)).size, cityDoors.length)
  for (const { id, pos, street, x, z, yaw, word, at, size } of cityDoors) {
    assert.equal(footprints.filter((b) => b.x === x && b.z === z).length, 1, id + ' footprint')
    assert.ok(words.has(word), id + ' vocabulary')
    assert.ok([...pos, ...street, ...at, ...size, yaw].every(Number.isFinite), id + ' coordinates')
    const nx = Math.round(Math.sin(yaw)),
      nz = Math.round(Math.cos(yaw))
    assert.ok(Math.abs(nx) + Math.abs(nz) === 1, id + ' cardinal orientation')
    const [w, h, d] = size
    const width = nx ? d : w,
      depth = nx ? w : d
    const opening = [at[0], at[2]]
    assert.ok(width >= 1.2 && width <= 7 && h >= 2 && h <= 3.5 && depth > 0 && depth <= 2, id + ' door size')
    assert.ok(dist(pos, opening) > 1.6 && dist(pos, opening) < 2.4, id + ' use distance')
    for (const point of [pos, street]) {
      const v = [point[0] - at[0], point[1] - at[2]]
      assert.ok(Math.abs(v[0] * nz - v[1] * nx) < 0.001 && v[0] * nx + v[1] * nz > 0, id + ' faces street')
      assert.ok(!nav.blocked(point, 0.49), id + ' clear ground')
    }
    assert.ok(dist(street, opening) > dist(pos, opening), id + ' entrance before pavement')
    assert.ok(nav.clear(street, pos, 1.5), id + ' clear approach')
    const target = new T.Vector3(...at)
    const area = new T.Box3().setFromCenterAndSize(target, new T.Vector3(w, h, d))
    const eye = new T.Vector3(street[0], 1.61, street[1])
    const ray = new T.Ray(eye, target.clone().sub(eye).normalize())
    const hit = ray.intersectBox(area, new T.Vector3())
    const surface = scan(ray)
    assert.ok(hit && surface, id + ' hit test')
    assert.ok(['дверь', 'вход'].includes(surface.word), id + ' physical portal')
    assert.ok(eye.distanceTo(hit) <= surface.distance + 0.05, id + ' clickable from street')
  }
})

test('Tomsk destinations are linked by collision-free walks including the bus stop and river bridge', (t) => {
  const { nav, stops, scene, update } = cityScene(t)
  const points = [
    ...cityDoors,
    { id: 'bus', pos: stops.bus },
    { id: 'arrival', pos: [0, 18] },
    { id: 'bridge', pos: [-34, 0] },
  ]
  for (const a of points)
    for (const b of points) {
      if (a === b) continue
      const description = a.id + ' to ' + b.id
      const path = nav.path(a.pos, b.pos)
      assert.ok(path.length > 0, description)
      let last = a.pos
      for (const p of path) {
        assert.ok(!nav.blocked(p) && nav.clear(last, p, 0.3), description)
        last = p
      }
      assert.ok(dist(last, b.pos) < 0.01, description + ' arrival')
    }
  for (const [sec, night] of [
    [0, 0],
    [25, 0],
    [37, 0.4],
    [54, 1],
  ]) {
    update(sec, night)
    scene.traverse((m) => {
      if (m.instanceMatrix) assert.ok(m.instanceMatrix.array.every(Number.isFinite), m.name)
      if (m.isPoints) assert.ok(m.geometry.attributes.position.array.every(Number.isFinite), m.name)
    })
  }
})
