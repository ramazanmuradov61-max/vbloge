import { chromium, webkit } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { fixture, authorData } from './fixture.js'
// Intercept *only* the fixture origin. No test header, fake user or token is sent to any Site.
const widths = [360, 375, 390, 402, 430, 440]
for (const engine of [chromium, webkit].filter(
  (e) => !process.env.ENGINE || e.name() === process.env.ENGINE,
)) {
  const browser = await engine.launch(
    engine === chromium && process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  )
  const edge = process.env.EDGE !== '0'
  const x = edge ? await (await import('./local.js')).local() : fixture(),
    errors = []
  // Playwright injects an inline 'body {}' stylesheet to synchronize WebKit
  // screenshots. Keep the functional run under the unmodified Worker CSP.
  const capture = engine !== webkit || process.env.CAPTURE === '1'
  const out = 'output/' + engine.name()
  await mkdir(out, { recursive: true })
  try {
    async function session(who) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        locale: 'ru-RU',
      })
      if (!edge)
        await context.route('**/*', async (r) => {
          const req = r.request(),
            url = new URL(req.url())
          if (url.origin !== x.origin) return r.abort()
          if (url.pathname.startsWith('/api/')) {
            const response = await x.dispatch(
              who,
              url.pathname.slice(4) + url.search,
              req.method(),
              req.postDataBuffer() || undefined,
              req.headers(),
            )
            const headers = Object.fromEntries(response.headers.entries())
            delete headers['content-encoding']
            delete headers['content-length']
            return r.fulfill({
              status: response.status,
              headers,
              body: Buffer.from(await response.arrayBuffer()),
            })
          }
          const p = url.pathname
          const f =
            p === '/'
              ? 'web/index.html'
              : p === '/domain.js'
                ? 'domain.js'
                : p.startsWith('/assets/')
                  ? '..' + p
                  : 'web' + p
          return r.fulfill({ path: f })
        })
      const p = await context.newPage()
      p.on('response', (r) => {
        if (r.status() >= 400) console.log(who, r.status(), r.url())
      })
      p.setDefaultTimeout(25000)
      p.on('pageerror', (err) => errors.push(err.message))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await p.goto(edge ? x.link(who) : x.origin + '/')
      return p
    }
    const go = async (p, path, selector) => {
      await p.goto(x.origin + '/#' + path)
      await p.locator(selector).first().waitFor()
    }
    const shot = async (p, id) => {
      await p.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.images].map((x) => {
            x.loading = 'eager'
            return x.decode()
          }),
        )
      })
      if (capture) await p.screenshot({ path: out + '/' + id + '.png', fullPage: true, caret: 'initial' })
    }
    const owner = await session('owner'),
      a = await session('aida'),
      buyer = await session('buyer')
    for (const [p, role] of [
      [owner, 'buyer'],
      [a, 'blogger'],
      [buyer, 'buyer'],
    ]) {
      const f = p.locator('[data-form=account]')
      await f.locator('[name=name]').fill(p === a ? 'Аида' : 'Кафе')
      await f.locator('select').selectOption(role)
      await f.locator('[type=submit]').click()
      await p.locator('#tabs button').waitFor()
    }
    await go(buyer, 'lead', '[data-form=lead]')
    const lead = buyer.locator('[data-form=lead]')
    for (const [name, value] of Object.entries({
      name: 'Олег',
      contact: 'oleg@example.invalid',
      company: 'Кофейня',
      product: 'Весеннее меню',
      city: 'Дербент',
      budget: '200000',
    }))
      await lead.locator('[name=' + name + ']').fill(value)
    await lead.locator('[type=submit]').click()
    await buyer.getByText('Заявка принята').waitFor()
    await go(owner, 'leads', '[data-do^=take]')
    await owner.getByText('Добавить в CRM').click()
    await owner.locator('[data-form=client]').waitFor()
    assert.equal(await owner.locator('[name=budget]').inputValue(), '200000')
    await owner.locator('[name=stage]').selectOption('discussion')
    await owner.locator('[name=note]').fill('Подборка к открытию')
    await owner.locator('[data-form=client] [type=submit]').click()
    await owner.getByText('Подборка к открытию').waitFor()
    await shot(owner, 'crm')
    await go(owner, 'person/new', '[data-form=person]')
    const person = owner.locator('[data-form=person]'),
      data = authorData()
    for (const name of ['name', 'email', 'handle', 'region', 'city', 'category', 'notes'])
      await person.locator('[name=' + name + ']').fill(data[name])
    await person.locator('[name=photo]').setInputFiles('../assets/images/profiles/amina-512.webp')
    await person
      .locator('[name=description]')
      .fill('Показываю новые места Дербента, снимаю обзоры кофеен и завтраков.')
    await person.locator('[data-do=addsocial]').click()
    for (const [name, value] of Object.entries(data.accounts[0])) {
      if (name !== 'platform')
        await person.locator('[name=' + (name === 'handle' ? 'nickname' : name) + ']').fill(String(value))
    }
    await person.locator('[type=submit]').click()
    await owner.locator('[data-do=invite]').click()
    const invitation = await owner.locator('#pane textarea').inputValue()
    await a.goto(invitation)
    await a.locator('[name=ownership]').check()
    await a.locator('[data-form=claim] [type=submit]').click()
    await a.getByText('Изменить прайс', { exact: true }).click()
    await a.locator('[data-do=addrate]').click()
    await a.locator('[name=format]').fill('Клип')
    await a.locator('[name=price]').fill('18000')
    await a.locator('[data-form=prices] [type=submit]').click()
    await a
      .getByText(/ВКонтакте · Клип/)
      .last()
      .waitFor()
    await owner.reload()
    await owner
      .getByText(/ВКонтакте · Клип/)
      .last()
      .waitFor()
    await a.locator('[name=authorize]').check()
    await a.locator('[data-form=publish] [type=submit]').click()
    await a.getByText('Открыть страницу', { exact: true }).waitFor()
    await go(buyer, 'authors', '[href="#u/aida"]')
    await buyer.locator('[href="#u/aida"]').click()
    await buyer.locator('[data-form=order]').waitFor()
    await shot(buyer, 'profile')
    await owner.reload()
    await owner.getByText('Опубликован', { exact: true }).waitFor()
    await buyer.locator('[data-form=order] [type=submit]').click()
    const campaign = buyer.locator('[data-form=campaign]')
    await campaign.locator('[name=title]').fill('Открытие кафе')
    await campaign
      .locator('[name=deadline]')
      .fill(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10))
    await campaign.locator('[name=terms]').fill('Покажите меню и адрес')
    await shot(buyer, 'basket')
    await campaign.locator('[type=submit]').click()
    await buyer.locator('[href^="#offer/"]').click()
    await buyer.locator('[data-form=message] textarea').fill('Можно в субботу?')
    await buyer.locator('[data-form=message] [type=submit]').click()
    await buyer
      .locator('.bubble')
      .filter({ hasText: 'Можно в субботу?' })
      .waitFor()
      .catch(async (err) => {
        console.log(await buyer.locator('body').innerText(), errors)
        throw err
      })
    await go(a, 'offers', '[href^="#offer/"]')
    await a.locator('[href^="#offer/"]').click()
    await a.locator('.bubble').filter({ hasText: 'Можно в субботу?' }).waitFor()
    if (edge) {
      // Interrupt only the polling transport, then ensure the open chat resynchronizes.
      await buyer.evaluate(() => {
        const original = window.fetch
        window.restoreNetwork = () => {
          window.fetch = original
        }
        window.fetch = (url, opts) =>
          String(url).startsWith('/api/offers/') && opts.method === 'GET'
            ? Promise.reject(new TypeError('Network unavailable'))
            : original(url, opts)
      })
      await buyer.locator('#connection').filter({ hasText: 'Нет связи' }).waitFor()
    }
    await a.locator('[data-form=message] textarea').fill('Да')
    await a.locator('[data-form=message] [type=submit]').click()
    await a
      .locator('.bubble.mine')
      .waitFor()
      .catch(async (err) => {
        console.log(await a.locator('body').innerText(), errors)
        throw err
      })
    if (edge) {
      await buyer.evaluate(() => window.restoreNetwork())
      await buyer.locator('.bubble').filter({ hasText: 'Да' }).waitFor()
      assert.equal(await buyer.locator('#connection').textContent(), '')
    }
    await a.locator('[data-form=message] textarea').blur()
    await a.locator('[data-form=message]').evaluate((el) => el.scrollIntoView({ block: 'end' }))
    await shot(a, 'negotiation')
    await a.locator('[data-do=accept]').click()
    await a.locator('[data-form=step0]').waitFor()
    await buyer.reload()
    await buyer.getByText('Подготовка контента', { exact: true }).first().waitFor()
    for (const width of widths)
      for (const [p, id] of [
        [buyer, 'buyer'],
        [a, 'blogger'],
        [owner, 'owner'],
      ]) {
        await p.setViewportSize({ width, height: 844 })
        await p.evaluate(() => document.fonts.ready)
        const result = await p.evaluate(() => ({
          overflow:
            document.documentElement.scrollWidth > innerWidth + 1 ||
            document.querySelector('.business').scrollWidth > innerWidth + 1,
          overlap:
            document.querySelector('.business').getBoundingClientRect().bottom >
            document.querySelector('#tabs').getBoundingClientRect().top,
          broken: [...document.images].filter((x) => x.complete && !x.naturalWidth).length,
        }))
        assert.deepEqual(result, { overflow: false, overlap: false, broken: 0 })
        if (capture)
          await p.screenshot({
            path: out + '/' + id + '-' + width + '.png',
            fullPage: true,
            caret: 'initial',
          })
      }
    await a.locator('[data-form=message] input').setInputFiles('../assets/images/profiles/amina-256.webp')
    await a.locator('[data-form=message] [type=submit]').click()
    await a.locator('.message-image img').waitFor()
    await buyer.reload()
    await buyer.locator('.message-image img').waitFor()
    await buyer.locator('.message-image img').evaluate((img) => img.decode())
    await Promise.all([
      a.waitForResponse((r) => r.url().endsWith('/draft')),
      a.locator('[data-form=message] textarea').fill('Вернусь к этому сообщению'),
    ])
    await a.reload()
    await a.locator('[data-form=message] textarea').waitFor()
    assert.equal(await a.locator('[data-form=message] textarea').inputValue(), 'Вернусь к этому сообщению')
    for (const [p, label, body, next] of [
      [a, 'Отправить креатив', 'Первая версия', 'Креатив на проверке'],
      [buyer, 'Запросить правки', 'Добавьте адрес', 'Нужны правки'],
      [a, 'Отправить повторно', 'Адрес указан', 'Креатив на проверке'],
      [buyer, 'Согласовать', 'Согласовано', 'Можно публиковать'],
      [a, 'Указать публикацию', 'https://example.invalid/video', 'Опубликовано'],
      [a, 'Отправить отчёт', 'Охват 4000', 'Отчёт на проверке'],
      [buyer, 'Принять работу', 'Работа принята', 'Работа принята'],
      [a, 'Завершить размещение', 'Закрываем', 'Завершено'],
    ]) {
      await p.reload()
      const f = p.locator('form[data-form^=step]').filter({ hasText: label }).first()
      await f.waitFor({ state: 'attached' })
      await f.evaluate((el) => {
        if (el.closest('details')) el.closest('details').open = true
      })
      await f.locator('textarea').fill(body)
      await f.locator('button[type=submit]').click()
      await p.locator('.biz-terms span').filter({ hasText: next }).waitFor()
    }
    await buyer.reload()
    await buyer.locator('[data-form=review] textarea').fill('Размещение вовремя')
    await buyer.locator('[data-form=review] button').click()
    await buyer.locator('[data-form=review]').waitFor({ state: 'detached' })
    await go(buyer, 'u/aida', '[data-form=order]')
    await buyer.getByText(/Размещение вовремя/).waitFor()
    await buyer.getByText(/Размещение вовремя/).scrollIntoViewIfNeeded()
    await shot(buyer, 'review')
    if (edge) {
      await go(buyer, 'settings', '[href="/signout-with-chatgpt"]')
      const previousCookies = await buyer.context().cookies()
      await buyer.locator('[href="/signout-with-chatgpt"]').click()
      await buyer.getByText('Вы вышли из тестового кабинета', { exact: false }).waitFor()
      const denied = await buyer.request.get(x.origin + '/api/me', {
        headers: { cookie: 'vb_test=' + previousCookies.find((c) => c.name === 'vb_test').value },
      })
      assert.equal(denied.status(), 401)
      await buyer.goto(x.link('buyer'))
      await buyer.locator('#tabs button').waitFor()
      await go(buyer, 'u/aida', '[data-form=order]')
      await buyer.getByText(/Размещение вовремя/).waitFor()
    }
    assert.deepEqual(errors, [])
    console.log(engine.name(), 'passed', widths)
  } finally {
    await browser.close()
    if (edge) await x.close()
    else x.sql.close()
  }
}
