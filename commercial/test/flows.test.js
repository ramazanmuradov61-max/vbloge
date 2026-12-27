import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { fixture, authorData, campaign } from './fixture.js'
async function setup(t) {
  if (process.env.EDGE) {
    const x = await (await import('./edge.js')).edge()
    t.after(x.close)
    return x
  }
  const x = fixture()
  t.after(() => x.sql.close())
  return x
}
const register = (c, role = 'buyer') => c('/register', { name: role, role })
const status = (n) => (e) => e.status === n
async function publish(author, profile_id) {
  const p = await author('/people/' + profile_id)
  return author('/people/' + profile_id + '/change', {
    version: p.version,
    action: 'publish',
    authorized: true,
  })
}
test('owner claim, profile isolation, basket, messages, counter, deal and review', async (t) => {
  const x = await setup(t),
    owner = x.client('owner'),
    buyer = x.client('buyer'),
    a = x.client('aida'),
    third = x.client('stranger'),
    guest = x.client(null)
  for (const person of [owner, buyer, third]) await register(person)
  await register(a, 'blogger')
  await assert.rejects(
    guest('/me').then((v) => {
      if (!v) throw Error('anonymous')
    }),
    /anonymous/,
  )
  await assert.rejects(third('/crm'), status(403))
  await assert.rejects(buyer('/people', authorData()), status(403))
  const p = await owner('/people', authorData())
  await assert.rejects(guest('/public/aida'), status(404))
  const { url } = await owner('/people/' + p.id + '/invite', { version: 1 })
  const proof = { token: url.split('=')[1], ownership: true }
  await assert.rejects(third('/claim', proof), status(409))
  await a('/claim', proof)
  await assert.rejects(a('/claim', proof), status(409))
  await a('/people/' + p.id + '/change', {
    action: 'pricing',
    version: 3,
    value: [{ platform: 'vk', format: 'Клип', price: 1900000 }],
  })
  assert.equal((await owner('/people/' + p.id)).prices[0].price, 1900000)
  await publish(a, p.id)
  const exposed = await guest('/public/aida')
  assert(!('contacts' in exposed || 'notes' in exposed || 'source' in exposed.accounts[0]))
  await buyer('/basket/' + p.id, { index: 0, version: exposed.version })
  const rows = await buyer('/basket')
  const data = { ...campaign, kind: 'direct', items: rows }
  const k = randomUUID()
  const c = await buyer('/campaigns', data, k)
  assert.equal((await buyer('/campaigns', data, k)).id, c.id)
  assert.equal((await buyer('/basket')).length, 0)
  const o = (await a('/offers'))[0],
    url2 = '/offers/' + o.id
  await assert.rejects(third(url2), status(404))
  await assert.rejects(buyer(url2 + '/accept', { version: 1 }), status(409))
  await a(url2 + '/send', { body: 'Подойдёт суббота?' })
  await buyer(url2 + '/send', { body: 'Да' })
  await a(url2 + '/counter', { version: 1, price: 1800000, message: 'Цена на субботу' })
  await assert.rejects(a(url2 + '/accept', { version: 1 }), status(409))
  const tries = await Promise.allSettled([
    buyer(url2 + '/accept', { version: 2 }),
    buyer(url2 + '/accept', { version: 2 }),
  ])
  assert.equal(tries.filter((t) => t.status === 'fulfilled').length, 1)
  assert.equal((await a(url2)).phase, 'preparing')
  assert.equal((await buyer(url2)).messages.length, 4)
  assert((await a('/notifications')).some((r) => r.event === 'deal.created'))
  await assert.rejects(buyer(url2 + '/step', { version: 1, next: 'creative', body: 'x' }))
  let v = 1
  for (const [actor, next] of [
    [a, 'creative'],
    [buyer, 'revision'],
    [a, 'creative'],
    [buyer, 'approved'],
    [a, 'published'],
    [a, 'report'],
    [buyer, 'accepted'],
    [a, 'completed'],
  ])
    await actor(url2 + '/step', { version: v++, next, body: 'https://example.invalid/content' })
  await buyer(url2 + '/review', { rating: 5, body: 'Вовремя' })
  await assert.rejects(buyer(url2 + '/review', { rating: 5, body: 'Повтор' }), status(409))
  assert.equal((await guest('/public/aida')).reviews.length, 1)
})
test('open market, 3 of 10, duplicate, cap, withdrawal and contested last slot', async (t) => {
  const { client } = await setup(t),
    buyer = client('buyer')
  await register(buyer)
  const c = await buyer('/campaigns', campaign),
    people = []
  for (const [i, price] of [1800000, 1900000, 2000000].entries()) {
    const handle = 'author' + i,
      a = client(handle)
    await register(a, 'blogger')
    const p = await a('/people', { ...authorData(handle), self: true })
    await publish(a, p.id)
    people.push(a)
    assert((await a('/campaigns')).available.some((v) => v.id === c.id))
    const path = '/campaigns/' + c.id + '/apply',
      input = { price, message: 'Готов' }
    await assert.rejects(a(path, { ...input, price: 2000001 }))
    const o = await a(path, input)
    await assert.rejects(a(path, input), status(409))
    await buyer('/offers/' + o.id + '/accept', { version: 1 })
  }
  const result = await buyer('/campaigns/' + c.id)
  assert.deepEqual([result.selected, result.free, result.used, result.left], [3, 7, 5700000, 14300000])
  for (const [budget, slots] of [
    [2000000, 2],
    [4000000, 1],
  ]) {
    const last = await buyer('/campaigns', { ...campaign, budget, slots })
    const apply = (a) => a('/campaigns/' + last.id + '/apply', { price: 1800000, message: 'Участвую' })
    const o = await apply(people[0])
    await people[0]('/offers/' + o.id + '/decline', { version: 1 })
    const ids = await Promise.all(people.slice(0, 2).map(apply))
    const tries = await Promise.allSettled(
      ids.map((i) => buyer('/offers/' + i.id + '/accept', { version: 1 })),
    )
    assert.equal(tries.filter((t) => t.status === 'fulfilled').length, 1)
  }
})
test('one application enters CRM once', async (t) => {
  const x = await setup(t),
    guest = x.client(null),
    owner = x.client('owner')
  await register(owner)
  const key = randomUUID(),
    d = {
      name: 'Контакт',
      contact: 'contact@example.invalid',
      company: 'Кафе',
      city: 'Дербент',
      product: 'Завтраки',
      budget: 2300000,
      kind: 'managed',
    }
  await guest('/leads', d, key)
  await guest('/leads', d, key)
  const leads = (await owner('/crm')).leads
  assert.equal(leads.length, 1)
  const path = '/leads/' + leads[0].id + '/convert'
  await owner(path, {})
  await assert.rejects(owner(path, {}), status(409))
  assert.equal((await owner('/crm')).clients.length, 1)
})
test('two priced placements are atomic and a price change invalidates checkout', async (t) => {
  const x = await setup(t),
    buyer = x.client('buyer'),
    a = x.client('amina'),
    b = x.client('aida')
  await register(buyer)
  for (const [author, handle] of [
    [a, 'amina'],
    [b, 'aida'],
  ]) {
    await register(author, 'blogger')
    const row = await author('/people', { ...authorData(handle), self: true })
    await publish(author, row.id)
    await buyer('/basket/' + row.id, { index: 0, version: 2 })
  }
  const items = await buyer('/basket')
  const checkout = { ...campaign, kind: 'direct', items }
  await assert.rejects(buyer('/campaigns', { ...checkout, budget: 3500000 }), status(409))
  const p = await buyer('/public/amina')
  await a('/people/' + p.id + '/change', {
    action: 'pricing',
    version: p.version,
    value: [{ platform: 'vk', format: 'Клип', price: 1950000 }],
  })
  await assert.rejects(buyer('/campaigns', checkout), status(409))
  assert.equal((await b('/offers')).length, 0)
  await buyer('/basket/' + p.id, { index: 0, version: p.version + 1 })
  const c = await buyer('/campaigns', { ...checkout, items: await buyer('/basket') })
  for (const creator of [a, b]) {
    const offers = await creator('/offers')
    assert.equal(offers.length, 1)
    await creator('/offers/' + offers[0].id + '/accept', { version: 1 })
  }
  const summary = await buyer('/campaigns/' + c.id)
  assert.equal(summary.used, 3750000)
  assert.equal(summary.free, 0)
  assert.equal(summary.selected, 2)
})
test('CSV, invite rotation, conflicting versions and publication withdrawal', async (t) => {
  const x = await setup(t),
    owner = x.client('owner'),
    a = x.client('aida'),
    guest = x.client(null)
  await register(owner)
  await register(a, 'blogger')
  const csv = 'name,handle,email,city,region,category\nАида,aida,aida@example.invalid,Дербент,Дагестан,Кафе'
  const preview = await owner('/import', { csv, confirm: false })
  assert.equal(preview.imported, 0)
  assert.equal((await owner('/people')).length, 0)
  await owner('/import', { csv, confirm: true })
  await assert.rejects(owner('/import', { csv, confirm: true }), status(409))
  const [p] = await owner('/people')
  const invite = (version) => owner('/people/' + p.id + '/invite', { version })
  const { url } = await invite(1)
  const next = await invite(2)
  await assert.rejects(invite(2), status(409))
  const claim = (link) => a('/claim', { token: link.split('=')[1], ownership: true })
  await assert.rejects(claim(url), status(409))
  await claim(next.url)
  const change = (version, action, value) => a('/people/' + p.id + '/change', { version, action, value })
  await change(4, 'edit', authorData())
  await change(5, 'pricing', authorData().prices)
  await publish(a, p.id)
  assert.equal((await guest('/public/aida')).id, p.id)
  await change(7, 'pause')
  await assert.rejects(guest('/public/aida'), status(404))
})
test('private R2 image and authenticated messaging stay scoped to the two parties', async (t) => {
  const x = await setup(t),
    owner = x.client('owner'),
    buyer = x.client('buyer'),
    a = x.client('aida')
  const raw = (who, path, body) =>
    x.dispatch(who, (process.env.EDGE ? '/api' : '') + path, body ? 'POST' : 'GET', body, {
      Origin: x.origin,
      'Content-Type': 'image/webp',
    })
  await register(owner)
  await register(buyer)
  await register(a, 'blogger')
  const p = await a('/people', { ...authorData(), self: true })
  await publish(a, p.id)
  const c = await buyer('/campaigns', campaign)
  const o = await a('/campaigns/' + c.id + '/apply', { price: 1800000, message: 'Готова' })
  const file = await (await import('node:fs/promises')).readFile('../assets/images/profiles/amina-256.webp')
  assert.equal((await raw('aida', '/files', Buffer.from('bad'))).status, 415)
  const uploaded = await raw('aida', '/files', file)
  assert.equal(uploaded.status, 200)
  const photo_id = (await uploaded.json()).id,
    path = '/files/' + photo_id
  assert.equal((await raw('buyer', path)).status, 404)
  const url = '/offers/' + o.id
  await a(url + '/send', { body: 'Материал', photo_id })
  const r = await raw('buyer', path)
  assert.equal(r.status, 200)
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), file)
  for (const who of ['owner', null]) assert.equal((await raw(who, path)).status, 404)
  await assert.rejects(buyer(url + '/send', { body: 'Повтор чужого вложения', photo_id }), status(409))
  const thread = await buyer(url)
  const last = thread.messages.at(-1)
  await buyer(url + '/seen', { seen: last.id })
  assert.equal((await a(url)).seen, last.id)
  await buyer(url + '/draft', { draft: 'Черновик' })
  assert.equal((await buyer(url)).draft, 'Черновик')
  assert.equal((await a(url)).draft, '')
  await assert.rejects(buyer(url + '/edit', { id: last.id, body: 'Правка чужого сообщения' }), status(409))
  await a(url + '/edit', { id: last.id, body: 'Изменено' })
  assert.equal((await buyer(url)).messages.at(-1).body, 'Изменено')
  await buyer(url + '/send', { reply_to: last.id, body: 'Спасибо' })
  assert.equal((await a(url)).messages.at(-1).reply_to, last.id)
})

test('only assigned accounts can access CRM and role changes never grant ownership', async (t) => {
  const x = await setup(t)
  const guest = x.client(null),
    buyer = x.client('buyer'),
    owner = x.client('owner')
  assert.equal(await guest('/me'), null)
  await assert.rejects(register(guest), status(401))
  await assert.rejects(register(buyer, 'owner'), status(409))
  await register(owner)
  await register(buyer)
  await buyer('/register', { role: 'blogger', owner: true, permissions: ['crm'] })
  const account = await buyer('/me')
  assert.deepEqual(account.permissions.sort(), ['advertise', 'respond'])
  await assert.rejects(buyer('/crm'), status(403))
  await assert.rejects(guest('/crm'), status(401))
  const url = process.env.EDGE ? '/api/register' : '/register'
  const response = await x.dispatch('buyer', url, 'POST', JSON.stringify({ role: 'buyer' }), {
    'content-type': 'application/json',
    origin: 'https://other.invalid',
  })
  assert.equal(response.status, 403)
  const key = randomUUID()
  const lead = {
    name: 'Тест',
    company: 'Кофейня',
    product: 'Меню',
    contact: 'test@example.invalid',
    kind: 'managed',
    city: 'Дербент',
    budget: 500000,
  }
  await guest('/leads', lead, key)
  await assert.rejects(guest('/leads', { ...lead, company: 'Другое' }, key), status(409))
  const [record] = (await owner('/crm')).leads
  const created = await owner('/leads/' + record.id + '/convert', {})
  await assert.rejects(buyer('/clients/' + created.id), status(403))
  const c = await owner('/clients/' + created.id)
  await owner('/clients', {
    ...c,
    note: 'Позвонить в среду',
    stage: 'discussion',
    task: 'Согласовать подборку',
  })
  await assert.rejects(owner('/clients', { ...c, stage: 'lost' }), status(409))
  const updated = await owner('/clients/' + c.id)
  assert.equal(updated.stage, 'discussion')
  assert.equal(updated.notes.length, 2)
})

test('owner bootstrap, private overview, suspension and access recovery', async (t) => {
  const x = await setup(t),
    a = x.client('author'),
    b = x.client('buyer'),
    owner = x.client('owner')
  await register(b)
  await assert.rejects(b('/admin'), status(403))
  assert.equal((await owner('/me')).ownerSetup, true)
  await register(owner)
  await register(a, 'blogger')
  const author = (await a('/me')).id
  const own = (await owner('/me')).id
  const p = await a('/people', { ...authorData('author'), self: true })
  await publish(a, p.id)
  await assert.rejects(
    a('/people/' + p.id + '/change', { action: 'pricing', value: [], version: 2 }),
    status(422),
  )
  const board = await owner('/admin')
  assert.equal(board.users.length, 3)
  assert(!JSON.stringify(board).includes('subject'))
  await assert.rejects(owner('/admin/' + own + '/suspend', { reason: 'Self' }), status(403))
  await assert.rejects(b('/admin/' + author + '/suspend', { reason: 'No' }), status(403))
  await owner('/admin/' + author + '/suspend', { reason: 'Проверка' })
  await assert.rejects(a('/me'), status(403))
  await assert.rejects(b('/public/author'), status(404))
  await owner('/admin/' + author + '/resume', {})
  assert.equal((await a('/people/' + p.id)).state, 'paused')
  await publish(a, p.id)
  assert.equal((await b('/public/author')).id, p.id)
})
test('Manager calendar rejects duplicate bookings, including repeated dates', async (t) => {
  const x = await setup(t)
  const o = x.client('owner')
  await register(o)
  const p = await o('/people', { name: 'Зарема' })
  const c = await o('/clients', {
    name: 'Али',
    company: 'Кофейня',
    city: 'Дербент',
    contact: 'Контакт',
    budget: 0,
    stage: 'new',
  })
  const slot = {
    day: '2030-05-01',
    clock: '13:00',
    state: 'confirmed',
    amount: 1200000,
    paid: 500000,
    format: 'Видео',
    profile_id: p.id,
    client_id: c.id,
    count: 3,
  }
  const key = randomUUID()
  const r = await o('/schedule', slot, key)
  assert.deepEqual(await o('/schedule', slot, key), r)
  await assert.rejects(o('/schedule', { ...slot, day: '2030-05-08' }), status(409))
  assert.equal((await o('/schedule')).events.length, 3)
  await o('/schedule/group', { ids: [p.id], star: true })
  assert.equal((await o('/people'))[0].starred, 1)
})
test('Owner refreshes due notifications once across visits', async (t) => {
  const x = await setup(t),
    o = x.client('owner')
  await register(o)
  const p = await o('/people', { name: 'Ирина' })
  const c = await o('/clients', {
    name: 'Ирина',
    company: 'Кафе',
    contact: 'Контакт',
    city: 'Дербент',
    stage: 'new',
    budget: 0,
  })
  await o('/schedule', {
    profile_id: p.id,
    client_id: c.id,
    day: '2020-01-01',
    clock: '12:00',
    amount: 15000,
    paid: 0,
    format: 'Клип',
    state: 'confirmed',
  })
  for (let i = 0; i < 2; i++) await o('/schedule/refresh', {})
  assert.equal((await o('/notifications')).filter((n) => n.event === 'booking.0').length, 1)
})
