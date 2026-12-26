import { edge } from './edge.js'
import { strict as assert } from 'node:assert'
const e = await edge(undefined, { CLOSED_PILOT: '1' })
try {
  const r = await e.dispatch(null, '/api/check-storage', 'POST', null, { 'X-Vbloge-Check': 'storage-v4' })
  assert.deepEqual(await r.json(), { d1: true, r2: true, release: 'phase4' })
  const o = e.client('owner')
  await o('/register', { role: 'buyer', name: 'Проверка' })
  assert.equal((await o('/admin')).users.length, 1)
  assert.equal((await o('/schedule')).events.length, 0)
  console.log('Cloud check transaction and cleanup passed')
} finally {
  await e.close()
}
