import { chromium } from 'playwright'
import { preview } from 'vite'
import { fresh } from '../src/core/state.js'
import assert from 'node:assert/strict'
const server = await preview({ base: './', preview: { port: 4298, host: '127.0.0.1' } })
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  executablePath: process.env.CHROMIUM_PATH,
})
const problems = []
try {
  const page = await browser.newPage({
    viewport: { width: 1240, height: 764 },
    deviceScaleFactor: process.env.QA ? 0.79 : 0.35,
  })
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => {
    problems.push(e.message)
    console.warn(e)
  })
  page.on('response', (res) => {
    if (res.status() >= 400) problems.push(res.url())
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.warn(msg.text())
  })
  const snap = async (name) => {
    if (process.env.QA) {
      await page.waitForTimeout(600)
      await page.screenshot({ path: '/tmp/game-' + name + '.png' })
    }
  }
  const b = (k) => page.locator('button[data-cmd="' + k + '"]:visible').first()
  const click = async (k) => {
    console.log(k)
    await b(k).click()
  }
  const state = async () => page.evaluate(() => JSON.parse(localStorage.getItem('gorodok.1.resume')))
  const where = async (a) => page.waitForSelector('#hud[data-area="' + a + '"]:visible')
  const visit = async (id) => {
    await click('places')
    await click('walk:' + id)
  }
  if (!process.env.QA)
    await page.addInitScript(() => {
      const next = requestAnimationFrame.bind(window)
      let t = performance.now()
      window.requestAnimationFrame = (f) => next((n) => f((t = Math.max(t + 120, n))))
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
        WebGL2RenderingContext.prototype[k] = () => {}
    })
  const s = fresh()
  Object.assign(s, { area: 'home', pos: [0, 1.85], step: 3, money: 25 })
  await page.addInitScript((x) => {
    localStorage.setItem('gorodok.1.resume', JSON.stringify(x))
  }, s)
  await page.goto(server.resolvedUrls.local[0])
  await click('start')
  await where('home')
  await snap('cottage')
  await click('go')
  await b('do:tea').waitFor()
  await snap('kettle')
  await click('do:tea')
  if (process.env.QA) await snap('tea')
  if (await b('skip').isVisible()) await click('skip')
  await click('next')
  await visit('fridge')
  await click('do:open')
  if (await b('skip').isVisible()) await click('skip')
  await snap('fridge')
  await visit('stove')
  await click('do:cook')
  await snap('recipes')
  await click('recipe:овсянка')
  await click('hintFood')
  await click('add:молоко')
  await click('add:овсянка')
  if (await b('skip').isVisible()) await click('skip')
  await visit('table')
  await click('do:eat')
  if (await b('skip').isVisible()) await click('skip')
  for (const [id, key] of [
    ['radio', 'radio'],
    ['sink', 'wash'],
    ['laundry', 'laundry'],
    ['shower', 'shower'],
    ['plant', 'water'],
    ['mop', 'sweep'],
    ['bed', 'make'],
    ['lamp', 'lamp'],
  ]) {
    await visit(id)
    await click('do:' + key)
    if (await b('skip').isVisible()) await click('skip')
  }
  await visit('bed')
  await click('do:sleep')
  await snap('sleep')
  if (await b('skip').isVisible()) await click('skip')
  await where('home')
  const h = await state()
  assert.equal(h.day, 2)
  assert.equal(h.life.energy, 100)
  assert.equal(h.life.dirty, 0)
  assert.equal(h.life.portions, 1)
  assert.equal(h.life.radio, true)
  assert.equal(h.life.record.shower, 1)
  await click('menu')
  await click('saves')
  await click('save:3')
  await click('load:3')
  await where('home')
  await visit('exit')
  await where('village')
  await visit('shop')
  await where('shop')
  await visit('counter')
  await click('buy:яйцо')
  await click('close')
  await visit('exit')
  await where('village')
  await visit('bus')
  await b('ride:tomskBus').waitFor()
  await snap('ticket')
  await click('ride:tomskBus')
  await snap('journey')
  if (await b('skip').isVisible()) await click('skip')
  await where('tomsk')
  await snap('tomsk')
  await visit('cafe')
  await where('cafe')
  await visit('counter')
  await click('order:суп')
  await visit('exit')
  await where('tomsk')
  await visit('tomskBus')
  await click('ride:lakeBus')
  if (await b('skip').isVisible()) await click('skip')
  await where('village')
  const end = await state()
  assert.equal(end.life.trips, 2)
  assert.equal(end.life.stock.яйцо, 4)
  assert.equal(end.life.radio, true)
  assert.ok(end.pos[0] > 17 && end.pos[1] > 17)
  assert.deepEqual(problems, [])
  console.log('Home, groceries, round trip passed')
} finally {
  await browser.close()
  await server.close()
}
