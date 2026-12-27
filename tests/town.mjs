import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { buildings, hostFor, rooms } from '../src/world/addresses.js'
import { fresh } from '../src/core/state.js'
import { deliveries } from '../src/core/bag.js'

const server = await preview({
  base: './',
  build: { outDir: process.env.TOWN_DIST || 'dist' },
  preview: { port: 4493, host: '127.0.0.1' },
})
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  executablePath: process.env.CHROMIUM_PATH,
})
const page = await browser.newPage({ viewport: { width: 1080, height: 700 }, deviceScaleFactor: 0.3 })
page.setDefaultTimeout(45000)
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
page.on('response', (res) => {
  if (res.status() >= 400) errors.push(res.url())
})
// Both an SVG marker and a scrollable address may have the same walk command.
// Use only visible buttons in the address list. The separate smoke test paints WebGL.
const button = (key) => page.locator('button[data-cmd="' + key + '"]:visible').first()
const click = async (key) => button(key).evaluate((el) => el.click())
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('gorodok.1.resume')))
const where = (area) => page.locator('#hud[data-area="' + area + '"]:visible').waitFor()
const visited = new Set()
const met = new Set()

async function walk(id) {
  await page.keyboard.press('m')
  await click('walk:' + id)
}

async function enter(id) {
  console.log('Entering', id)
  await where(rooms[id])
  await walk(id)
  await where(id)
  const s = await state()
  assert.equal(s.area, id)
  assert.ok(s.visits[id] > 0, id + ' recorded visit')
  visited.add(id)
}

async function leave(id) {
  await where(id)
  await walk('exit')
  await where(rooms[id])
  assert.equal((await state()).area, rooms[id])
}

async function host(id) {
  await page.keyboard.press('m')
  await button('waitHost').or(button('walk:host')).first().waitFor()
  if (await button('waitHost').isVisible()) {
    await click('waitHost')
    assert.ok(await button('walk:host').isVisible(), 'wait for ' + id + ' shift at ' + (await state()).time)
  }
  await click('walk:host')
  await page.locator('button[data-cmd^="hostLine:"]:visible').first().waitFor()
  assert.equal(await page.locator('#hud').getAttribute('data-host'), hostFor(id))
  if (await button('hostLine:tip').isVisible()) {
    await click('hostLine:tip')
    await button('nearLesson').waitFor()
  }
  await button('nearLesson').waitFor()
  met.add(id)
}

async function board(from, to, area) {
  await walk(from)
  await click('ride:' + to)
  if (await button('skip').isVisible()) await click('skip')
  await where(area)
  assert.equal((await state()).area, area)
}

async function saveAndReturn(area, slot) {
  await where(area)
  const before = await state()
  await click('menu')
  await click('saves')
  await click('save:' + slot)
  await click('load:' + slot)
  await where(area)
  const after = await state()
  for (const key of ['area', 'bag', 'money', 'visits'])
    assert.deepEqual(after[key], before[key], key + ' save and load')
}

async function errandLoop() {
  const jobs = [
    ['bakery', 'rolls'],
    ['school', 'herbs'],
    ['greenhouse', 'honey'],
  ]
  assert.deepEqual(
    deliveries.map(({ origin, id }) => [origin, id]),
    jobs,
  )
  await enter('bakery')
  await host('bakery')
  for (const [index, [from, parcel]] of jobs.entries()) {
    const destination = jobs[(index + 1) % jobs.length][0]
    console.log('Delivery', parcel, from, 'to', destination)
    await click('offer')
    await click('accept:' + parcel)
    await button('hold:' + parcel).waitFor()
    assert.ok((await state()).bag.items.includes(parcel))
    await click('close')
    if (!index) await saveAndReturn(from, 1)
    await leave(from)
    await enter(destination)
    await host(destination)
    await click('deliver:' + parcel)
    await click('hold:' + parcel)
    assert.equal((await state()).bag.held, parcel)
    await click('apply:' + parcel)
    await button('hostLine:thanks').waitFor()
    const s = await state()
    assert.ok(s.bag.done[parcel])
    assert.ok(!s.bag.items.includes(parcel))
    assert.equal(s.bag.held, '')
    assert.equal(s.money, 6 * (index + 1))
  }
  assert.equal(await button('offer').count(), 0)
  await click('close')
  await saveAndReturn('bakery', 2)
  await leave('bakery')
}

async function tour(area) {
  const next = buildings.filter((d) => rooms[d.id] === area && !visited.has(d.id))
  // Walk between adjacent addresses instead of teleporting to doorways.
  while (next.length) {
    const {
      pos: [x, z],
    } = await state()
    const distance = (d) => Math.hypot(x - d.pos[0], z - d.pos[1])
    next.sort((a, b) => distance(a) - distance(b))
    const { id } = next.shift()
    await enter(id)
    if (hostFor(id)) {
      await host(id)
      await click('nearLesson')
      await page.locator('button[data-cmd^="hear:"]:visible').first().waitFor()
      await click('close')
    }
    await leave(id)
  }
}

try {
  await page.addInitScript(() => {
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
      WebGL2RenderingContext.prototype[k] = () => {}
    const next = requestAnimationFrame.bind(window)
    let t = performance.now()
    window.requestAnimationFrame = (fn) => next((stamp) => fn((t = Math.max(t + 120, stamp))))
  })
  // Use free exploration for the all-address tour. Both story routes
  // exercise the authored introductions from a fresh arrival.
  await page.addInitScript((record) => localStorage.setItem('gorodok.1.resume', JSON.stringify(record)), {
    ...fresh(),
    chapter: 6,
    step: 2,
    ended: true,
    time: 525,
  })
  await page.goto(server.resolvedUrls.local[0])
  await click('start')
  await where('village')
  await errandLoop()
  await tour('village')
  await board('bus', 'tomskBus', 'tomsk')
  await tour('tomsk')
  await board('tomskBus', 'bus', 'village')
  const s = await state()
  assert.equal(s.life.trips, 2)
  assert.equal(s.money, 18)
  assert.deepEqual(s.bag.done, { rolls: true, herbs: true, honey: true })
  assert.equal(visited.size, 34)
  assert.deepEqual(visited, new Set(buildings.map((d) => d.id)))
  assert.deepEqual(met, new Set(buildings.filter((d) => hostFor(d.id)).map((d) => d.id)))
  assert.ok(buildings.every((d) => s.visits[d.id] > 0))
  await enter('school')
  await host('school')
  await click('findSound')
  await where('school')
  await button('listenAgain').waitFor()
  await page.keyboard.press('m')
  await page.locator('button[data-cmd^="walk:"]').filter({ hasText: 'гло́бус' }).first().click()
  await page.locator('button[data-cmd^="quiz:"]:visible').first().waitFor()
  assert.equal((await state()).money, 20)
  assert.ok((await state()).found.school)
  await click('close')
  await leave('school')
  assert.deepEqual(errors, [])
  console.log('Passed', visited.size, 'interiors,', met.size, 'hosts, three parcels, two saves, two rides')
} catch (error) {
  console.error(
    await page
      .evaluate(() => ({
        area: document.querySelector('#hud')?.dataset.area,
        ui: document.body.innerText.slice(0, 500),
      }))
      .catch(() => null),
  )
  throw error
} finally {
  await browser.close()
  await server.close()
}
