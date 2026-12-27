import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { buildings } from '../src/world/addresses.js'
import { createRoom } from '../src/world/rooms.js'
import { createCottage } from '../src/world/cottage.js'
import { createCampus } from '../src/world/campus.js'
import { createInvestigation } from '../src/world/investigation.js'
import { shoulder } from '../src/world/indoor.js'
test('Door frames and furnishings leave a clear view of Aleksei on arrival at every address', (t) => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  for (const d of buildings) {
    const group = new T.Group()
    const room = !['home', 'museum', 'library', 'old', 'bunker', 'archive', 'university'].includes(d.id)
      ? createRoom(T, group, d)
      : d.id === 'home'
        ? createCottage(T, group)
        : ['university', 'archive'].includes(d.id)
          ? createCampus(T, group, d.id)
          : createInvestigation(T, group, d.id)
    const camera = new T.PerspectiveCamera(71, 1.6, 0.07, 190)
    shoulder(camera, room, room.spawn, 0, 0.32)
    group.updateMatrixWorld(true)
    camera.updateMatrixWorld(true)
    assert.ok(camera.position.z > room.spawn[1] + 0.68, d.id + ' behind player')
    for (const height of [1.68, 1.15, 0.74]) {
      const point = new T.Vector3(room.spawn[0], height, room.spawn[1])
      const ray = new T.Raycaster(
        camera.position,
        point.clone().sub(camera.position).normalize(),
        0.07,
        point.distanceTo(camera.position),
      )
      assert.equal(ray.intersectObject(group, true).length, 0, d.id + ' blocked at ' + height)
      assert.ok(Math.abs(point.project(camera).y) < 0.96, d.id + ' in frame')
    }
  }
})
