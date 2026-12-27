import { test } from 'node:test'
import assert from 'node:assert/strict'
import { S, fresh, mastery, learn, allowed, tick, clock, on } from '../src/core/state.js'
test('Mastery changes on spaced successes and cannot be farmed by clicking', () => {
  Object.assign(S, fresh())
  const id = 'w0120'
  assert.equal(mastery(S.words[id]), 0)
  assert.equal(mastery(learn(id)), 1)
  assert.equal(mastery(learn(id, true)), 2)
  for (let i = 0; i < 5; i++) learn(id, true)
  assert.equal(S.words[id].right, 1)
  tick(10)
  learn(id, true)
  tick(44)
  learn(id, true)
  assert.equal(S.words[id].right, 2)
  tick(1)
  assert.equal(mastery(learn(id, true)), 3)
  assert.equal(allowed({ practiced: 1, chores: 1 }), false)
  S.chores++
  assert.equal(allowed({ practiced: 1, chores: 1 }), true)
})
test('Sleeping past midnight resets daily tasks and preserves restored places', () => {
  Object.assign(S, fresh())
  let count = 0
  on('morning', () => count++)
  S.clean.park = 50
  S.time = 450
  S.done.job = true
  tick(1470)
  assert.equal(S.day, 2)
  assert.equal(count, 1)
  assert.equal(clock(S.time), '08:00')
  assert.equal(S.clean.park, 50)
  assert.deepEqual(S.done, {})
})

test('Lake cleanup lets Aleksei take measurements and later publish them with Maria', () => {
  Object.assign(S, fresh())
  const field = { zone: 'lake', atLeast: 25, practiced: 1 }
  const publish = { flag: 'q2_1_1', practiced: 2 }
  learn('w0001', true)
  assert.equal(allowed(field), false)
  S.clean.lake = 25
  assert.equal(allowed(field), true)
  learn('w0002', true)
  assert.equal(allowed(publish), false)
  S.flags.q2_1_1 = true
  assert.equal(allowed(publish), true)
})
