import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './fixture.js'
import { telegramNotice, deadlineNotice } from '../telegram.js'
test('private mode and pinned owner require trusted, matching site identity', async (t) => {
  const x = fixture()
  t.after(() => x.sql.close())
  x.env.CLOSED_PILOT = '1'
  for (const path of ['/admin', '/files/missing', '/public/missing', '/crm', '/notifications']) {
    const r = await x.dispatch(null, path, 'GET')
    assert.equal(r.status, 401)
  }
  const owner = x.client('owner')
  await owner('/register', { role: 'buyer', name: 'Владелец' })
  const wrong = await x.dispatch(null, '/admin', 'GET', undefined, {
    'oai-authenticated-user-id': 'another-id',
    'oai-authenticated-user-email': x.env.OWNER_EMAIL,
  })
  assert.equal(wrong.status, 401)
  const changed = await x.dispatch(null, '/admin', 'GET', undefined, {
    'oai-authenticated-user-id': 'owner',
    'oai-authenticated-user-email': 'wrong@example.invalid',
  })
  assert.equal(changed.status, 403)
  assert.equal((await owner('/admin')).users.length, 1)
})
test('notification templates contain no chat or contact data and are recipient scoped', () => {
  const alert = { id: 1, user_id: 'b', event: 'message.sent', body: 'private text', contact: 'contact' }
  assert.equal(telegramNotice(alert, 'a'), null)
  assert.equal(telegramNotice({ ...alert, read_at: 'today' }, 'b'), null)
  assert(!JSON.stringify(telegramNotice(alert, 'b')).includes('private'))
  const deal = { id: 'd', author_id: 'a', buyer_id: 'b', state: 'creative', due: '2027-01-03' }
  const end = Date.parse('2027-01-03T23:59:59+03:00')
  for (const h of [48, 24, 12]) {
    const now = end - h * 3600000
    assert.equal(deadlineNotice(deal, 'b', now).key, deadlineNotice(deal, 'b', now + 30000).key)
    assert(deadlineNotice(deal, 'a', now).text.includes(String(h)))
    assert.equal(deadlineNotice(deal, 'c', now), null)
    assert.equal(deadlineNotice({ ...deal, state: 'published' }, 'b', now), null)
  }
  assert.equal(deadlineNotice(deal, 'b', end), null)
})
