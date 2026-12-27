import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { readFileSync } from 'node:fs'
import { createCottage } from '../src/world/cottage.js'
import { createCampus } from '../src/world/campus.js'
import { createInvestigation } from '../src/world/investigation.js'
import { navigation } from '../src/world/paths.js'
import { fresh, S, tick, read } from '../src/core/state.js'
import { changeLife, cook, groceries, dishes, outdoorReward } from '../src/core/life.js'

const vocab = new Set(JSON.parse(readFileSync('src/data/vocab.json')).map((w) => w.plain))
test('Seven interiors have reachable entrances and working interaction points', (t) => {
  const orig = T.TextureLoader.prototype.load
  T.TextureLoader.prototype.load = () => new T.Texture()
  t.after(() => (T.TextureLoader.prototype.load = orig))
  const failures = []
  const keys = {
    home: ['desk', 'kettle', 'stove', 'bed', 'laundry', 'sink'],
    museum: ['model'],
    library: ['folders'],
    old: ['picture'],
    bunker: ['contract', 'seal', 'tape'],
    archive: ['plans'],
    university: ['verify'],
  }
  for (const [id, targets] of Object.entries(keys)) {
    const fn =
      id === 'home' ? createCottage : ['archive', 'university'].includes(id) ? createCampus : createInvestigation
    const room = fn(T, new T.Group(), id),
      nav = navigation(room.boxes, true)
    assert.ok(!nav.blocked(room.spawn))
    for (const key of ['exit', ...targets])
      assert.ok(
        room.items.some((e) => e.id === key),
        id + ' ' + key,
      )
    for (const e of room.items) {
      if (nav.blocked(e.pos) || !nav.path(room.spawn, e.pos).length || !vocab.has(e.word))
        failures.push([id, e.id, e.pos, e.word])
      for (const from of room.items) if (!nav.path(from.pos, e.pos).length) failures.push([id, from.id, e.id])
      assert.ok(e.at.every(Number.isFinite) && e.size.every((n) => n > 0))
    }
    room.update?.(12, 0.5)
  }
  assert.deepEqual(failures, [])
})
test('Recipes spend only ingredients on hand and can always be replenished', () => {
  const s = fresh(),
    h = s.life
  h.stock.сметана = 0
  const before = { ...h.stock }
  assert.ok(!cook(h, 'рис'))
  assert.deepEqual(h.stock, before)
  for (const [dish, items] of Object.entries(dishes)) {
    s.money = 30
    for (const word of items) if (word !== 'вода') assert.ok(groceries(s, word))
    assert.ok(cook(h, dish))
    assert.equal(h.meal, dish)
    assert.ok(!cook(h, dish))
    assert.ok(changeLife(s, 'eat'))
    assert.equal(h.meal, '')
  }
  assert.equal(h.portions, 7)
  s.money = 0
  assert.ok(!groceries(s, 'лук'))
  assert.ok(changeLife(s, 'rations'))
  assert.ok(!changeLife(s, 'rations'))
})
test('Daily jobs and food survive time skips without awarding tokens twice', () => {
  Object.assign(S, fresh())
  const h = S.life
  changeLife(S, 'make')
  changeLife(S, 'make')
  assert.equal(S.money, 2)
  changeLife(S, 'laundry')
  changeLife(S, 'wash')
  assert.equal(S.money, 6)
  cook(h, 'суп')
  tick(1440)
  assert.equal(h.meal, 'суп')
  assert.ok(!h.washed && !h.made)
  changeLife(S, 'make')
  assert.equal(S.money, 8)
  changeLife(S, 'eat')
  assert.equal(h.dirty, 1)
})
test('Original village save loads with a stocked house and original progress', (t) => {
  const old = fresh()
  delete old.life
  delete old.area
  old.chapter = 4
  old.flags.q1_2 = true
  globalThis.localStorage = { getItem: () => JSON.stringify(old) }
  t.after(() => delete globalThis.localStorage)
  const record = read()
  assert.equal(record.area, 'village')
  assert.equal(record.chapter, 4)
  assert.ok(record.flags.q1_2 && record.life.stock.хлеб > 0)
})

test('A meal and a comfortable home earn an extra token for outdoor jobs', () => {
  const s = fresh(),
    h = s.life
  changeLife(s, 'make')
  assert.equal(outdoorReward(h), 3)
  cook(h, 'суп')
  changeLife(s, 'eat')
  assert.equal(outdoorReward(h), 4)
  h.full = 49
  assert.equal(outdoorReward(h), 3)
})
