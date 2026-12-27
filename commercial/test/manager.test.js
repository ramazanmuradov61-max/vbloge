import { fixture } from './fixture.js'
import { strict as assert } from 'node:assert'
import { tick } from '../portable/jobs.js'
const { client, sql } = fixture()
const o = client('owner'),
  a = client('author'),
  b = client('buyer')
for (const c of [o, a, b]) await c('/register', { role: c === a ? 'blogger' : 'buyer', name: 'Кабинет' })
const ids = [],
  customers = []
for (let i = 0; i < 100; i++) ids.push((await o('/people', { name: 'Автор ' + i })).id)
for (let i = 0; i < 50; i++)
  customers.push(
    (
      await o('/clients', {
        name: 'Партнёр',
        company: 'Кофейня ' + i,
        city: 'Дербент',
        contact: 'Контакт',
        budget: 0,
        stage: 'new',
      })
    ).id,
  )
sql.exec('DELETE FROM quotas')
const order = {
  day: '2030-05-01',
  clock: '13:00',
  state: 'confirmed',
  amount: 1200000,
  paid: 500000,
  format: 'Видео',
  note: 'Приватно',
  profile_id: ids[0],
  client_id: customers[0],
}
for (let i = 0; i < 100; i++)
  await o('/schedule', { ...order, profile_id: ids[i], client_id: customers[i % 50], count: 3 })
const t = performance.now()
const d = await o('/schedule')
assert.deepEqual([d.events.length, d.publishers.length, d.clients.length], [300, 100, 50])
console.log('snapshot ms', Math.round(performance.now() - t))
await assert.rejects(o('/schedule', { ...order, clock: '13:30' }), { status: 409 })
await assert.rejects(
  o('/schedule', { ...order, state: 'blocked', day: '2030-04-30', interval: 1, count: 2 }),
  { status: 409 },
)
assert.equal((await o('/schedule')).events.length, 300)
await assert.rejects(b('/schedule', order), { status: 403 })
const path = '/people/' + ids[0]
const token = (await o(path + '/invite', { version: (await o(path)).version })).url.split('=')[1]
assert.ok((await a('/claim', { token, ownership: true })).pending)
await assert.rejects(b('/claim', { token, ownership: true }))
assert.equal((await a('/schedule')).events.length, 0)
const p = await o(path)
await o(path + '/approve', { applicant: p.request.applicant, version: p.version })
const entries = (await a('/schedule')).events
assert.equal(entries.length, 3)
assert.equal(entries[0].note, undefined)
assert.equal(entries[0].paid, undefined)
assert.equal((await b('/schedule')).events.length, 0)
const key = '/schedule/' + entries[0].id
await o(key, { ...order, clock: '14:30', version: 1 })
await assert.rejects(o(key, { ...order, version: 1 }), { status: 409 })
assert.equal((await a('/schedule')).events[0].clock, '14:30')
await a('/schedule/prefs', { hours: [1], morning: false })
const time = Date.parse('2030-05-01T14:30:00+03:00')
for (const h of [48, 24, 3, 1, 0]) for (let i = 0; i < 2; i++) tick(sql, time - h * 3600000)
assert.equal(
  sql
    .prepare(
      "SELECT count(*) n FROM alerts WHERE subject=? AND event IN ('booking.48','booking.24','booking.3','booking.1','booking.0')",
    )
    .get(entries[0].id).n,
  6,
)
assert.equal(sql.prepare("SELECT count(*) n FROM alerts WHERE event='morning'").get().n, 3)
const group = await o('/import', {
  records: [1, 2].map((n) => ({
    name: 'Лейла',
    handle: 'lea' + n,
    city: 'Дербент',
    region: 'Дагестан',
    category: 'Кафе',
  })),
  confirm: true,
})
assert.equal(group.imported, 2)
sql.close()
