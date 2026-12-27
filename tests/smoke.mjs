import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const live = process.env.GAME_URL,
  server = live ? null : await preview({ base: './', preview: { port: 4273, host: '127.0.0.1' } })
const url = live || server.resolvedUrls.local[0]
const browser = await chromium.launch({
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  executablePath: process.env.CHROMIUM_PATH,
})
const errors = []
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 640 },
    deviceScaleFactor: process.env.QA ? 0.8 : 0.4,
  })
  page.setDefaultTimeout(90000)
  page.on('pageerror', (e) => {
    errors.push(String(e))
    console.warn(e)
  })
  page.on('response', (res) => {
    if (res.status() >= 400) {
      errors.push(res.url())
      console.warn(res.status(), res.url())
    }
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.warn(msg.text())
  })
  if (process.env.EXPECT_COMMIT) {
    let ok = false
    for (let i = 0; i < 18; i++) {
      const revision = await page.request.get(url + 'revision.txt?ts=' + Date.now())
      if (revision.ok() && (await revision.text()).trim() === process.env.EXPECT_COMMIT) {
        ok = true
        break
      }
      await page.waitForTimeout(5000)
    }
    assert.ok(ok, 'published revision is stale')
  }
  const c = (s) => page.locator('[data-cmd="' + s + '"]:visible').first()
  const click = async (k) => {
    console.log(k)
    await c(k).click()
  }
  const snap = async (name) => {
    if (process.env.QA) await page.screenshot({ path: '/tmp/' + name + '.png' })
  }
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  await snap('title')
  await page.locator('h1').hover()
  assert.equal(await page.locator('h1').innerText(), 'Gorodok')
  await page.mouse.move(0, 0)
  await click('start')
  await c('skip').waitFor()
  await page.waitForTimeout(900)
  await snap('cinema')
  await click('skip')
  await c('interact').waitFor()
  await snap('game')
  console.log('Visible triangles', await page.locator('#world').getAttribute('data-triangles'))
  await click('go')
  await c('reply:0').waitFor()
  await snap('dialogue')
  await click('reply:0')
  await click('next')
  await click('go')
  await click('chore:металл')
  await click('chore:пластик')
  await click('next')
  await click('book')
  await click('book:words')
  await snap('words')
  await click('lesson')
  await click('topic:Приезд')
  await click('look:w0001')
  await click('form:inspect')
  await click('quiz:w0001')
  await click('check:w0001')
  await click('close')
  await click('menu')
  await click('saves')
  await click('save:1')
  let save = await page.evaluate(() => JSON.parse(localStorage.getItem('gorodok.1.1')))
  assert.equal(save.chores, 1)
  assert.equal(save.step, 2)
  assert.ok(save.words.w0069.right)
  assert.equal(save.words.w0001.right, 1)
  await click('load:1')
  await c('go').waitFor()
  if (process.env.QA) {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(600)
    await snap('phone')
    await click('go')
    await c('reply:0').waitFor()
    await snap('ivan')
    await click('reply:0')
    await click('next')
    await c('go').waitFor()
    console.log('reached', await page.locator('#quest').innerText())
  }
  assert.deepEqual(errors, [])
  console.log('Passed', url)
} finally {
  await browser.close()
  await server?.close()
}
