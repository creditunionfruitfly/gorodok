import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { fresh } from '../src/core/state.js'
import staff from '../src/data/staff.json' with { type: 'json' }
import asides from '../src/data/asides.json' with { type: 'json' }
import maria from '../src/data/dialogue/maria.json' with { type: 'json' }
import sveta from '../src/data/dialogue/sveta.json' with { type: 'json' }

const server = await preview({ base: './', preview: { port: 4495, host: '127.0.0.1' } })
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  executablePath: process.env.CHROMIUM_PATH,
})
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 680 }, deviceScaleFactor: 0.4 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.setDefaultTimeout(60000)
  const button = (k) => page.locator('button[data-cmd="' + k + '"]:visible').first()
  const click = (k) => button(k).evaluate((el) => el.click())
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('gorodok.1.resume')))
  const room = (area, person = '') =>
    page.locator('#hud[data-area="' + area + '"][data-host="' + person + '"]:visible').waitFor()
  async function load(k, area, person) {
    await click('menu')
    await click('saves')
    await click('load:' + k)
    await room(area, person)
  }
  async function spoken(line) {
    await page.locator('#layer .prose .ru').filter({ hasText: line.ru }).first().waitFor()
  }
  async function visit(id) {
    await click('places')
    await click('walk:' + id)
  }
  const old = {
    ...fresh(),
    pos: [0, 2],
    area: 'pharmacy',
    known: ['sveta', 'maria'],
    album: ['town', 'maria', '13'],
    bonds: { maria: 2 },
    time: 600,
  }
  await page.addInitScript(
    (records) => {
      for (const [slot, value] of Object.entries(records))
        localStorage.setItem('gorodok.1.' + slot, JSON.stringify(value))
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
        WebGL2RenderingContext.prototype[k] = () => {}
      const next = requestAnimationFrame.bind(window)
      let t = performance.now()
      window.requestAnimationFrame = (fn) => next((stamp) => fn((t = Math.max(stamp, t + 120))))
    },
    {
      resume: old,
      1: { ...fresh(), time: 1370 },
      2: { ...fresh(), chapter: 3, area: 'energy', pos: [0, 2], time: 590 },
      3: { ...fresh(), area: 'shop', pos: [0, 2], time: 1380 },
    },
  )
  await page.goto(server.resolvedUrls.local[0])
  await click('start')
  await room('pharmacy', 'lydia')
  assert.deepEqual((await state()).known, [])
  assert.deepEqual((await state()).album, ['town'])
  await visit('host')
  await spoken(staff.lydia.hello)
  await click('hostLine:tip')
  await spoken(staff.lydia.tip)
  await click('close')
  assert.deepEqual((await state()).known, ['lydia'])
  await click('book')
  await click('book:people')
  await click('find:lydia')
  await spoken(staff.lydia.again)
  await click('close')
  console.log('Old pharmacy save repaired and Lydia has a distinct return greeting')
  await load(1, 'village')
  await click('go')
  await spoken(maria.q1_0.line)
  await click('close')
  assert.equal((await state()).step, 0)
  assert.deepEqual((await state()).known, [])
  await click('go')
  await click('reply:0')
  await page.keyboard.press('Escape')
  await room('village')
  assert.equal((await state()).step, 1)
  assert.ok((await state()).flags.q1_0_0)
  await click('book')
  await click('book:people')
  await click('find:maria')
  await spoken(asides.bottle)
  await click('next')
  assert.equal((await state()).step, 1)
  console.log('After-hours Maria reply advances exactly once and gives the next clue')
  await load(2, 'energy')
  await click('places')
  assert.equal(await button('walk:host').count(), 0)
  assert.equal(await button('waitHost').count(), 0)
  await click('close')
  await click('go')
  await room('village')
  await click('go')
  await spoken(sveta.q4_0.line)
  await click('reply:0')
  await click('next')
  await visit('energy')
  await room('energy', 'sveta')
  await visit('exit')
  await room('village')
  await visit('clinic')
  await room('clinic', 'viktor')
  await visit('host')
  await spoken(staff.viktor.hello)
  await click('close')
  console.log('Sveta at her story location then inside the plant, Viktor at the clinic')
  await load(3, 'shop')
  await visit('counter')
  await button('waitHost').waitFor()
  assert.equal(await button('buy:яйцо').count(), 0)
  assert.equal(await button('walk:host').count(), 0)
  await click('waitHost')
  await click('walk:host')
  await spoken(staff.galina.hello)
  await click('close')
  await room('shop', 'galina')
  assert.equal((await state()).day, 2)
  assert.equal((await state()).step, 0)
  assert.deepEqual((await state()).known, ['galina'])
  assert.deepEqual(errors, [])
  console.log('Empty shop, overnight wait and next shift passed')
} finally {
  await browser.close()
  await server.close()
}
