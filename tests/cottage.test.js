import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { S, fresh } from '../src/core/state.js'
import { createCottage } from '../src/world/cottage.js'
import { pickInside, shoulder } from '../src/world/indoor.js'
import { navigation, angle, clamp } from '../src/world/paths.js'

// Use actual merged triangles and camera collision, with no image decoder or GPU.
function setup(t) {
  const original = S.life
  S.life = fresh().life
  t.after(() => {
    S.life = original
  })
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group(),
    hero = new T.Group()
  const { items: all, boxes, update, spawn } = createCottage(T, group)
  const items = Object.fromEntries(all.map((e) => [e.id, { ...e, area: 'home' }]))
  const room = { group, items, all: Object.values(items), boxes, spawn, hasDishes: () => S.life.dirty > 0 }
  const ray = new T.Raycaster()
  function aim(origin, target) {
    const p = new T.Vector3(...origin)
    ray.set(p, new T.Vector3(...target).sub(p).normalize())
    return pickInside(ray, room, hero)?.id
  }
  function render(changes = {}) {
    Object.assign(S.life, changes)
    for (let k = 0; k < 60; k++) update(k / 60, 0.5)
    group.updateMatrixWorld(true)
  }
  render()
  return { room, hero, aim, render }
}
test('Cottage fixtures pick their own surface from their approach and shoulder camera', (t) => {
  const { room, aim, render } = setup(t)
  const camera = new T.PerspectiveCamera()
  const nav = navigation(room.boxes, true)
  for (const open of [false, true]) {
    render({ open, made: open, meal: open ? 'суп' : '', washed: open, tea: open, dirty: 2 })
    for (const { id, at, pos } of room.all) {
      assert.ok(nav.path(room.spawn, pos).length, id)
      assert.equal(aim([pos[0], 1.72, pos[1]], at), id, id + ' at eye level')
      const yaw = angle(pos, [at[0], at[2]]) - Math.PI
      shoulder(camera, room, pos, yaw, clamp(0.35 + (1.05 - at[1]) * 0.24, 0.22, 0.62))
      assert.equal(aim(camera.position.toArray(), at), id, id + ' from follow camera')
    }
  }
})
test('A click cannot pass through Aleksei, a wall or an empty spot to another object', (t) => {
  const { room, aim, hero, render } = setup(t)
  const from = [-2.48, 1.75, -4.16]
  const at = room.items.dishes.at
  assert.equal(aim(from, at), 'dishes')
  render({ dirty: 0, open: true })
  assert.equal(aim(from, at), undefined, 'washed plates are gone')
  assert.equal(aim([-1.98, 2, -3.86], [-1.98, 1, -3.86]), undefined, 'counter beside the kettle')
  assert.equal(aim([-3.21, 0.42, -0.64], [-3.21, 0, -0.64]), undefined, 'floor under the table')
  assert.equal(aim([-2.93, 1.73, 3.27], [-5.71, 1.63, 3.96]), undefined, 'wall behind the open shower curtain')
  assert.equal(aim([1, 1.67, 2.33], room.items.bed.at), undefined, 'opaque bedroom partition')
  assert.equal(aim([-3.28, 1.6, -2.85], [-3.17, 1, -1.84]), undefined, 'chair in front of the table')
  assert.equal(aim([-3.59, 1.42, -1.6], [-3.43, 1.42, -2.73]), 'fridge', 'hinged fridge panel')
  const actor = new T.Mesh(new T.BoxGeometry(0.66, 1.8, 0.34), new T.MeshBasicMaterial())
  actor.position.set(-1.69, 0.9, -3.43)
  hero.add(actor)
  hero.updateMatrixWorld(true)
  const tea = [-1.69, 1.74, -2.93]
  assert.equal(aim(tea, room.items.kettle.at), undefined)
  hero.visible = false
  assert.equal(aim(tea, room.items.kettle.at), 'kettle')
})
