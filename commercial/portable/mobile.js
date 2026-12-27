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
    page.setDefaultTimeout(8000)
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
      'calendar',
      'finance',
      'analytics',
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
    const post = async (path, data) => {
      const r = await page.request.post(origin + '/api' + path, {
        data,
        headers: { Origin: origin, 'Idempotency-Key': crypto.randomUUID() },
      })
      assert.ok(r.ok(), path + ' ' + r.status())
      return r.json()
    }
    const { id } = await post('/people', { name: 'Зарема' })
    const { url } = await post('/people/' + id + '/invite', { version: 1 })
    await post('/clients', {
      name: 'Али',
      company: 'Кофейня',
      city: 'Дербент',
      contact: 'Контакт',
      budget: 0,
      stage: 'new',
    })
    await page.goto(origin + '/#order')
    const booking = page.locator('[data-form=booking]')
    await booking.locator('[name=profile_id]').selectOption(id)
    await booking.locator('[name=format]').fill('Видео')
    await booking.locator('[name=amount]').fill('20000')
    await booking.locator('button').click()
    await page.locator('.booking a').first().click()
    await booking.locator('[name=clock]').fill('16:00')
    await booking.locator('button').click()
    await page.locator('.booking').filter({ hasText: '16:00' }).waitFor()
    console.log('order rescheduled')
    const guest = await browser.newPage({ viewport: { width: 375, height: 812 } })
    guest.setDefaultTimeout(8000)
    guest.on('pageerror', (e) => errors.push(e.message))
    await guest.goto(url)
    await guest.locator('a[href*="invite="]').click()
    await guest.locator('[data-mode=signup]').click()
    await guest.locator('[name=email]').fill('blogger@example.invalid')
    await guest.locator('form button').click()
    await guest.locator('#message').filter({ hasText: 'письмо' }).waitFor()
    assert.ok(code.includes('~'))
    await guest.goto(code)
    await guest.locator('[name=password]').fill('test-password-1234')
    await guest.locator('form button').click()
    await guest.locator('[name=name]').fill('Зарема')
    await guest.locator('form[data-form=account] button').click()
    await guest.locator('[name=ownership]').check()
    await guest.locator('[data-form=claim] button').click()
    await guest.getByText('Запрос отправлен').waitFor()
    await page.goto(origin + '/#person/' + id)
    await page.locator('[data-do=approve]').click()
    await page.locator('[data-do=approve]').waitFor({ state: 'detached' })
    await guest.goto(origin + '/#calendar')
    await guest.locator('.booking').filter({ hasText: '16:00' }).waitFor()
    await guest.reload()
    await guest.locator('.booking').filter({ hasText: '16:00' }).waitFor()
    console.log('claimed with separate session')
    // Scale only the in-memory fixture, without using production accounts.
    const replicate = (table, base, fields) => {
      const row = { ...base, ...fields, id: crypto.randomUUID() }
      sql
        .prepare(
          'INSERT INTO ' +
            table +
            ' (' +
            Object.keys(row).join(',') +
            ') VALUES(' +
            Object.keys(row)
              .map(() => '?')
              .join(',') +
            ')',
        )
        .run(...Object.values(row))
      return row.id
    }
    const source = sql.prepare('SELECT * FROM profiles WHERE id=?').get(id)
    const customer = sql.prepare('SELECT * FROM clients').get()
    const slot = sql.prepare('SELECT * FROM placements').get()
    const clients = [customer.id],
      profiles = sql
        .prepare('SELECT id FROM profiles')
        .all()
        .map((row) => row.id)
    for (let i = 1; i < 50; i++) clients.push(replicate('clients', customer, { company: 'Клиент ' + i }))
    for (let i = 2; i < 100; i++)
      profiles.push(
        replicate('profiles', source, {
          user_id: null,
          claimed_at: null,
          email_hash: 'unbound:' + i,
          handle: 'author' + i,
          name: 'Автор ' + i,
          state: 'draft',
        }),
      )
    for (const [i, pid] of profiles.entries())
      for (let j = 0; j < 3; j++) {
        if (pid === id && !j) continue
        const start = slot.start + j * 86400000
        replicate('placements', slot, {
          profile_id: pid,
          client_id: clients[i % 50],
          start,
          finish: start + 3600000,
          day: new Date(start + 10800000).toISOString().slice(0, 10),
        })
      }
    await page.goto(origin + '/#people')
    await page.locator('#matches .biz-row').nth(99).waitFor()
    const elapsed = await page.evaluate(() => {
      const input = document.querySelector('[name=q]')
      input.value = 'Автор 99'
      const begin = performance.now()
      input.form.requestSubmit()
      return performance.now() - begin
    })
    await page.getByText('Автор 99', { exact: true }).waitFor()
    assert.equal(await page.locator('#matches .biz-row').count(), 1)
    await page.goto(origin + '/#calendar/' + slot.day + '/list')
    await page.waitForFunction(() => document.querySelectorAll('.booking').length === 300)
    for (const width of [360, 375, 390, 402, 430, 440]) {
      await page.setViewportSize({ width, height: 844 })
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }
    console.log(engine.name(), '100 profiles / 50 clients / 300 events, search ms', elapsed)
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'passed owner / XLSX + photo / demo / 6 widths')
  } finally {
    sql.close()
    listener.close()
    listener.closeAllConnections()
    await browser.close()
  }
}
