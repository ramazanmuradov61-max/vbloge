import { application, open } from './server.js'
import { backup } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { authorData } from '../test/fixture.js'
const original = open(':memory:'),
  origin = 'https://local.invalid'
const inbox = new Map()
const app = application(
  original,
  origin,
  async (address, url) => inbox.set(address, url.split('#')[1]),
  'owner@example.invalid',
)
const email = 'owner@example.invalid',
  password = 'test-' + randomUUID()
async function call(path, body, cookie = '', status = 200) {
  const raw = Buffer.isBuffer(body)
  const r = await app(
    new Request(origin + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        origin,
        cookie,
        'content-type': raw ? 'image/webp' : 'application/json',
        'Idempotency-key': randomUUID(),
        'oai-authenticated-user-id': 'owner',
        'oai-authenticated-user-email': email,
      },
      body: !body ? undefined : raw ? body : JSON.stringify(body),
    }),
    'local',
  )
  assert.equal(r.status, status, path + ' ' + r.status)
  return path === '/account' ? r.headers.get('set-cookie')?.split(';')[0] : r.json()
}
await call('/api/admin', null, '', 401)
await call('/api/leads', { kind: 'self' }, '', 401)
await call('/account', { action: 'signup', email })
const proof = { action: 'confirm', token: inbox.get(email), password }
const first = await call('/account', proof)
await call('/account', proof, '', 409)
await call('/api/register', { name: 'Test', role: 'buyer' }, first)
await call('/api/admin', null, first)
await call('/account', { action: 'reset', email })
const next = password + '!'
await call('/account', { action: 'confirm', token: inbox.get(email), password: next })
await call('/api/admin', null, first, 401)
await call('/account', { action: 'login', email, password }, '', 401)
const session = await call('/account', { action: 'login', email, password: next })
const file = readFileSync('../assets/images/profiles/amina-256.webp')
const img = await call('/api/files', file, session)
const rows = Array.from({ length: 100 }, (_, i) => ({
  name: 'Имя ' + i,
  handle: 'test' + i,
  email: 't' + i + '@example.invalid',
  category: 'Кафе',
  city: 'Дербент',
  region: 'Дагестан',
  platform: 'vk',
  followers: '1000',
  views: '300',
  reach: '400',
  comments: '4',
  likes: '45',
  er: '2,6',
  source: 'Автор',
  measured_on: '2026-01-01',
  format: 'Клип',
  price: '12000,50',
  photo_id: i === 0 ? img.id : null,
}))
for (let i = 0; i < 100; i += 5) {
  const records = rows.slice(i, i + 5)
  const r = await call('/api/import', { records, confirm: true }, session)
  assert.equal(r.imported, records.length)
}
const duplicate = await call('/api/import', { records: [rows[0]] }, session)
assert(duplicate.rows[0].error)
assert.equal((await call('/api/public')).length, 0)
const author = 'author@example.invalid'
await call('/account', { action: 'signup', email: author })
const a = await call('/account', { action: 'confirm', token: inbox.get(author), password })
await call('/api/register', { name: 'Автор', role: 'blogger' }, a)
const p = await call('/api/people', { ...authorData('author'), self: true }, a)
await call('/api/people/' + p.id + '/change', { action: 'publish', version: 1, authorized: true }, a)
const pub = await call('/api/public')
assert.equal(pub.length, 1)
assert(!('notes' in pub[0]))
await call('/api/basket/' + p.id, { index: 0, version: 2 }, session)
const items = await call('/api/basket', null, session)
await call(
  '/api/campaigns',
  { title: 'Меню', terms: 'Клип', budget: 2000000, items, kind: 'direct', deadline: '2099-01-01' },
  session,
)
const [offer] = await call('/api/offers', null, a)
await call('/api/offers/' + offer.id + '/accept', { version: 1 }, a)
const dir = mkdtempSync('../restore-')
try {
  await backup(original, dir + '/copy.db')
  const copy = open(dir + '/copy.db')
  assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
  assert.equal(copy.prepare('PRAGMA foreign_key_check').all().length, 0)
  const tables = original.prepare("select name from sqlite_master where type='table'").all()
  for (const { name } of tables)
    assert.deepEqual(
      copy.prepare('SELECT * FROM ' + name + ' ORDER BY rowid').all(),
      original.prepare('SELECT * FROM ' + name + ' ORDER BY rowid').all(),
    )
  assert(file.equals(copy.prepare('SELECT data FROM objects').get().data))
  console.log(
    'Verified email, reset, invalidated sessions, imports, public catalog, order, deal and full backup',
    tables.length,
    'tables',
  )
  copy.close()
} finally {
  original.close()
  rmSync(dir, { recursive: true })
}
