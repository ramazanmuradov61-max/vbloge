import { chromium, webkit } from 'playwright'
import { application, open, server } from './server.js'
import { strict as assert } from 'node:assert'
import { once } from 'node:events'
for (const engine of [chromium, webkit]) {
  const sql = open(':memory:')
  let code
  const listener = server(
    (...args) => app(...args),
    () => origin,
  )
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  const origin = 'http://127.0.0.1:' + listener.address().port
  const app = application(sql, origin, async (email, url) => (code = url), 'owner@example.invalid')
  const browser = await engine.launch(engine === chromium ? { executablePath: process.env.CHROMIUM } : {})
  try {
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      locale: 'ru-RU',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(origin)
    await page.getByText('Каталог блогеров').first().waitFor()
    await page.locator('#identity a').click()
    await page.locator('[data-mode=signup]').click()
    await page.locator('[name=email]').fill('owner@example.invalid')
    await page.locator('form button').click()
    await page.locator('#message').filter({ hasText: 'письмо' }).waitFor()
    await page.goto(code)
    await page.locator('[name=password]').fill('test-password-1234')
    await page.locator('form button').click()
    await page.locator('[name=name]').fill('Пилот')
    await page.locator('select').selectOption('buyer')
    await page.locator('form[data-form=account] button').click()
    await page.getByText('Рабочий день').first().waitFor()
    for (const path of [
      'home',
      'admin',
      'people',
      'import',
      'leads',
      'clients',
      'client/new',
      'person/new',
      'demo',
    ]) {
      await page.goto(origin + '/#' + path)
      await page.waitForFunction(
        () =>
          document.querySelector('#view h1,#view h2') &&
          !document.querySelector('#view').innerText.includes('Не удалось'),
      )
      for (const width of [360, 375, 390, 402, 430, 440]) {
        await page.setViewportSize({ width, height: 844 })
        assert(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth + 1 &&
              document.querySelector('.business').scrollWidth <= innerWidth + 1,
          ),
          path + width,
        )
      }
      if (path === 'import') {
        const f = page.locator('[data-form=csv]')
        await f.locator('[name=file]').setInputFiles('portable/example.xlsx')
        await f.locator('[name=photos]').setInputFiles('../assets/images/profiles/amina-256.webp')
        await f.locator('button').click()
        await page.locator('[data-do=import]').waitFor()
        await page.locator('[data-do=import]').click()
        await page.getByText('Пример', { exact: true }).waitFor()
      }
    }
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'passed owner / XLSX + photo / demo / 6 widths')
  } finally {
    sql.close()
    listener.close()
    listener.closeAllConnections()
    await browser.close()
  }
}
