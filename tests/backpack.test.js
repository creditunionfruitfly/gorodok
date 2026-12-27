import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fresh } from '../src/core/state.js'
import { deliveries, give, migrateBag, needs, putOn, receive, useGear } from '../src/core/bag.js'
const steps = JSON.parse(readFileSync('src/data/chapters.json')).flatMap((ch) => ch.steps)
test('Each required item is earned earlier, restored from pre-backpack saves and used only at its step', () => {
  const s = fresh()
  assert.equal(putOn(s, 'lens'), false)
  for (const { key } of steps) {
    const item = needs[key]
    const legacy = structuredClone(s)
    delete legacy.bag
    migrateBag(legacy)
    assert.deepEqual(legacy.bag.items, s.bag.items)
    if (item) {
      assert.equal(useGear(s, item, key), false)
      assert.ok(putOn(s, item))
      assert.equal(useGear(s, item, 'q1_0'), false)
      assert.equal(s.bag.held, item)
      assert.ok(useGear(s, item, key))
      assert.equal(s.bag.used[key], item)
      assert.equal(s.bag.held, '')
    }
    s.flags[key] = true
    receive(s, key)
    assert.deepEqual(receive(s, key), [])
  }
  assert.deepEqual(s.bag.used, needs)
  assert.equal(Object.keys(s.bag.used).length, 7)
})
test('An equipped parcel is delivered once and only to its intended address', () => {
  const s = fresh()
  for (const { id, origin, to } of deliveries) {
    assert.ok(give(s.bag, id))
    assert.equal(give(s.bag, id), false)
    assert.ok(putOn(s, id))
    assert.equal(useGear(s, id, null, origin), false)
    migrateBag(s)
    assert.equal(s.bag.held, id)
    s.area = to
    s.ended = false
    assert.equal(useGear(s, id, null, to), false, 'wait for introductions')
    s.ended = true
    s.time = 1380
    assert.equal(useGear(s, id, null, to), false, 'nobody on shift')
    s.time = 540
    assert.ok(useGear(s, id, null, to))
    assert.equal(useGear(s, id, null, to), false)
    assert.equal(putOn(s, id), false)
  }
  assert.equal(s.money, 18)
  assert.deepEqual(s.bag.items, ['flask'])
})
test('The flask has two servings and does not overfill energy', () => {
  const s = fresh()
  s.life.energy = 70
  for (const energy of [92, 100]) {
    putOn(s, 'flask')
    assert.ok(useGear(s, 'flask'))
    assert.equal(s.life.energy, energy)
  }
  putOn(s, 'flask')
  assert.equal(useGear(s, 'flask'), false)
  assert.equal(s.bag.tea, 0)
})
