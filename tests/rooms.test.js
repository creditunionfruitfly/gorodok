import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { readFileSync } from 'node:fs'
import { listening, hostFor } from '../src/world/addresses.js'
import { cityDoors } from '../src/world/cityPlan.js'
import { villageDoors } from '../src/world/villagePlan.js'
import { createRoom } from '../src/world/rooms.js'
import { pickInside } from '../src/world/indoor.js'
import { navigation } from '../src/world/paths.js'

const words = new Set(JSON.parse(readFileSync('src/data/vocab.json')).map((w) => w.plain))
const originals = new Set(['home', 'old', 'library', 'bunker', 'museum', 'archive', 'university'])
test('Every new interior has reachable furniture, a host, and an unobstructed exit', () => {
  const failures = []
  for (const door of [...villageDoors, ...cityDoors]) {
    if (originals.has(door.id)) continue
    const group = new T.Group()
    const { items, boxes, spawn, update } = createRoom(T, group, door)
    const nav = navigation(boxes, true)
    assert.ok(hostFor(door.id), door.id)
    assert.ok(
      items.some((e) => e.word === listening[door.id]),
      door.id + ' listening word',
    )
    const must = ['host', 'exit']
    if (['cafe', 'shop', 'market', 'bakery'].includes(door.kind)) must.push('counter')
    for (const id of must)
      assert.ok(
        items.some((i) => i.id === id),
        door.id + ' missing ' + id,
      )
    group.updateMatrixWorld(true)
    const room = { group, items: {}, all: items }
    const ray = new T.Raycaster(),
      hero = new T.Group()
    for (const e of items) {
      // Test the first solid surface, not just a ray vs the selection box.
      // The cast's host is attached later when the room is shown in game.
      if (e.id !== 'host') {
        const from = new T.Vector3(e.pos[0], 1.72, e.pos[1])
        ray.set(from, new T.Vector3(...e.at).sub(from).normalize())
        const result = pickInside(ray, room, hero)
        if (result !== e) failures.push([door.id, 'click', e.word, result?.word])
      }

      if (!words.has(e.word)) failures.push([door.id, 'unknown word', e.word])
      if (nav.blocked(e.pos, 0.36) || !nav.path(spawn, e.pos).length) failures.push([door.id, e.word, e.pos])
      for (const from of items) if (!nav.path(from.pos, e.pos).length) failures.push([door.id, from.word, e.word])
      assert.ok(e.at.every(Number.isFinite) && e.size.every((n) => n > 0))
    }
    update(2, 1)
    update(20, 0)
    assert.equal(new Set(items.map((i) => i.id)).size, items.length)
    assert.ok(new Set(items.map((i) => i.word)).size >= 8)
  }
  assert.deepEqual(failures, [])
})
