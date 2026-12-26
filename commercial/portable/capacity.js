import { open, application } from './server.js'
import { authorData } from '../test/fixture.js'
import { profile } from '../domain.js'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
const db = open(':memory:')
const origin = 'https://local.invalid'
const app = application(db, origin)
db.exec('BEGIN')
for (let i = 0; i < 1100; i++) {
  const id = randomUUID(),
    creator = i < 100
  db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?)').run(
    id,
    randomUUID(),
    'Автор ' + i,
    Number(!creator),
    Number(creator),
    new Date().toISOString(),
  )
  if (creator) {
    const data = authorData('pilot' + i)
    const row = {
      ...profile(data),
      id: randomUUID(),
      curator_id: id,
      user_id: id,
      email_hash: randomUUID(),
      prices: JSON.stringify(data.prices),
      dates: '[]',
      state: 'published',
      publication_at: new Date().toISOString(),
    }
    db.prepare(
      'INSERT INTO profiles (' +
        Object.keys(row).join(',') +
        ') VALUES(' +
        Object.keys(row)
          .map(() => '?')
          .join(',') +
        ')',
    ).run(...Object.values(row))
  }
}
db.exec('COMMIT')
const timings = []
let size
for (let i = 0; i < 100; i++) {
  const start = performance.now()
  const r = await app(new Request(origin + '/api/public'), 'local')
  const bytes = await r.arrayBuffer()
  size = bytes.byteLength
  assert.equal(JSON.parse(new TextDecoder().decode(bytes)).length, 100)
  timings.push(performance.now() - start)
}
timings.sort((a, b) => a - b)
console.log({
  catalogBytes: size,
  p50ms: timings[49],
  p95ms: timings[94],
  requests: timings.length,
  accounts: 1100,
})
db.close()
