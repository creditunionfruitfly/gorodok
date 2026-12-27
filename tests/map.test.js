import test from 'node:test'
import assert from 'node:assert/strict'
import { villageDoors } from '../src/world/villagePlan.js'
import { cityDoors } from '../src/world/cityPlan.js'
import { mapEntries, footprint, plan } from '../src/world/plan.js'
import { makeBag } from '../src/core/bag.js'

for (const [town, doors] of [
  ['village', villageDoors],
  ['tomsk', cityDoors],
]) {
  test(town + ' footprints are separate and map markers include the current quest', () => {
    const city = town === 'tomsk'
    const buildings = doors.map((d) => ({ ...d, type: 'door', name: d }))
    const goal = { id: 'maria', pos: [0.9, 23], name: { ru: 'Мария', en: 'Maria' }, type: 'npc' }
    const region = { items: Object.fromEntries(buildings.map((d) => [d.id, d])), all: [...buildings, goal] }
    const svg = plan(region, city, [0, 25], goal, makeBag())
    assert.doesNotMatch(svg, /undefined|NaN/)
    assert.equal(mapEntries(region, city, goal).length, doors.length + 1)
    assert.equal(mapEntries(region, city, buildings[0]).length, doors.length)
    for (const a of [...buildings, goal]) {
      assert.equal(svg.split('data-cmd="walk:' + a.id + '"').length, 2)
      if (a.type !== 'door') continue
      const [x, z, w, d] = footprint(a)
      assert.ok([x, z, w, d].every(Number.isFinite))
      for (const b of doors)
        if (b.id !== a.id) {
          const [u, v, m, n] = footprint(b)
          assert.ok(Math.abs(x - u) >= (w + m) / 2 || Math.abs(z - v) >= (d + n) / 2, a.id + ' and ' + b.id)
        }
    }
  })
}
