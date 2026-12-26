import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './fixture.js'
import { bot } from '../portable/bot.js'
test('Bot requires opt-in, verified webhook, private chat and one-time link', async (t) => {
  const x = fixture()
  t.after(() => x.sql.close())
  const user = x.client('buyer')
  const { id } = await user('/register', { role: 'buyer', name: 'Кафе' })
  const secret = 'x'.repeat(36),
    sent = []
  assert.equal(bot(x.sql, {}), null)
  const b = bot(x.sql, { enabled: true, token: 'invalid', name: 'pilotbot', secret }, async (_, r) => {
    sent.push(JSON.parse(r.body))
    return Response.json({ ok: true })
  })
  const update = {
    message: {
      from: { id: 123 },
      chat: { id: 123, type: 'private' },
      text: '/start ' + b.link(id).split('=')[1],
    },
  }
  assert(!b.webhook('other', update))
  assert(b.webhook(secret, update))
  assert(!b.webhook(secret, update))
  x.sql
    .prepare('INSERT INTO alerts(user_id,event,subject,created_at) VALUES(?,?,?,?)')
    .run(id, 'message.sent', 'hidden', '2099-01-01')
  await b.flush()
  await b.flush()
  assert.equal(sent.length, 1)
  assert(!sent[0].text.includes('hidden'))
  update.message.text = '/stop'
  assert(b.webhook(secret, update))
})
