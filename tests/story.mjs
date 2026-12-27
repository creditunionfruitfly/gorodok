import { chromium } from 'playwright'
import { needs } from '../src/core/bag.js'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const chapters = JSON.parse(fs.readFileSync('src/data/chapters.json'))
const investigate = process.env.LAKE_ROUTE === '1'
const server = await preview({ base: './', preview: { port: investigate ? 4289 : 4276, host: '127.0.0.1' } })
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  executablePath: process.env.CHROMIUM_PATH,
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 580 }, deviceScaleFactor: 0.3 })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.warn(e)
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url())
  })
  // The smoke suite renders the real scene. Run long-route logic with painting
  // suppressed, still exercising the scheduler, physics, input and progression.
  await page.addInitScript(() => {
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
      WebGL2RenderingContext.prototype[k] = () => {}
    const next = requestAnimationFrame.bind(window)
    let prev = performance.now()
    window.requestAnimationFrame = (fn) =>
      next((t) => {
        prev = Math.max(t, prev + 120)
        fn(prev)
      })
  })
  await page.goto(server.resolvedUrls.local[0])
  const b = (k) => page.locator('[data-cmd="' + k + '"]:visible').first()
  const click = async (k) => {
    await b(k).waitFor()
    await page.evaluate((k) => {
      const el = [...document.querySelectorAll('[data-cmd]')].find(
        (x) => x.dataset.cmd === k && x.offsetWidth,
      )
      if (!el) throw Error(k + ' button disappeared')
      el.click()
    }, k)
  }
  await click('start')
  for (const [i, c] of chapters.entries()) {
    await click('skip')
    for (const [j, q] of c.steps.entries()) {
      await b('go').waitFor()
      console.log('Step', q.key, q.target)

      for (let leg = 0; leg < 8; leg++) {
        await b('go').waitFor()
        const [area, id] = await page.evaluate(() => [
          document.querySelector('#hud').dataset.area,
          document.querySelector('#hud').dataset.target,
        ])
        console.log('  walk', area, id)
        const portal = [
          'exit',
          'home',
          'archive',
          'university',
          'old',
          'museum',
          'bunker',
          'library',
        ].includes(id)
        await click('go')
        if (portal) {
          await page.waitForFunction((prev) => document.querySelector('#hud').dataset.area !== prev, area, {
            timeout: 50000,
          })
          continue
        }
        if (id === 'tomskBus' || id === 'bus') {
          await click(id === 'bus' ? 'ride:tomskBus' : 'ride:bus')
          await click('skip')
          continue
        }
        const expected =
          q.room ||
          { tea: 'home', mail: 'home', cook: 'home', backup: 'home', plans: 'archive', verify: 'university' }[
            q.action
          ] ||
          'village'
        assert.equal(area, expected)
        break
      }
      if (needs[q.key]) {
        const item = needs[q.key]
        await click('hold:' + item)
        await click('apply:' + item)
        if (q.key === 'q6_1') {
          await page.locator('#film:visible').filter({ hasText: 'Two years earlier' }).waitFor()
          await click('skip')
        }
      }
      if (['tea', 'mail', 'backup', 'cook'].includes(q.action)) {
        await click('do:' + q.action)
        if (q.action === 'cook') {
          await click('recipe:суп')
          for (const word of ['картофель', 'морковь', 'лук']) await click('add:' + word)
        }
        if (q.action === 'cook') {
          await click('skip')
          await page.waitForFunction(() =>
            document.querySelector('#film').textContent.includes('Supper with friends'),
          )
        }
        await click('skip')
      }
      if (q.action === 'verify') await click('number:12')
      if (q.action === 'verify' || q.action === 'plans') await click('number:17')
      if (q.target === 'sort') await click('chore:пластик')
      if (q.target === 'repair') await click('chore:ключ')
      const node = JSON.parse(fs.readFileSync('src/data/dialogue/' + q.speaker + '.json'))[q.key]
      if (investigate && q.key === 'q2_1') {
        await b('locked:1').waitFor()
        await click('close')
        await click('book')
        await click('book:tools')
        await click('local:lake')
        await click('chore:пластик')
        await page.waitForFunction(
          () => JSON.parse(localStorage.getItem('gorodok.1.resume')).clean.lake >= 25,
        )
        await click('go')
      }
      if (investigate && ['q2_1', 'q4_2', 'q7_1', 'q7_2'].includes(q.key)) await click('reply:1')
      else if (node.choices.length) await click(j % 2 === 0 || node.choices[1].gate ? 'reply:0' : 'reply:1')
      await click('next')
      const state = await page.evaluate(() => JSON.parse(localStorage.getItem('gorodok.1.resume')))
      assert.ok(state.flags[q.key], q.key)
      if (q.key === 'q1_4' || q.key === 'q4_3') assert.equal(state.time, 480)
      if (q.key === 'q6_0') assert.equal(state.bag.used.q6_1, undefined)
    }
  }
  await click('skip')
  await click('close')
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('gorodok.1.resume')))
  assert.equal(data.ended, true)
  assert.deepEqual(data.bag.used, needs)
  assert.equal(data.album.length, 23)
  assert.equal(data.life.trips, 2)
  assert.equal(data.life.recipes.суп, 1)
  assert.equal(data.life.record.tea, 1)
  if (investigate) {
    for (const key of ['q2_1_1', 'q4_2_1', 'q7_1_1', 'q7_2_1']) assert.ok(data.flags[key], key)
    assert.equal(data.clean.lake, 25)
    assert.equal(data.chores, 3)
  }
  assert.deepEqual(errors, [])
  console.log('Finished story', data.chores, data.album.length)
} catch (e) {
  console.warn(await browser.contexts()[0].pages()[0].locator('body').innerText())
  throw e
} finally {
  await browser.close()
  await server.close()
}
