// Fixed private Sites deployment check. No user identity, parameters or customer data.
// Every D1 statement runs in a single transaction, including cleanup and assertions.
import { storage } from './storage.js'
import { uid, profile } from './domain.js'

export async function storageCheck(env) {
  const db = storage(env)
  const id = uid(),
    at = new Date().toISOString()
  const key = 'checks/' + id
  const p = profile({ name: 'Проверка', handle: 'check-' + id, category: '—', city: '—', region: '—' })
  db.put('members', { id, subject: id, name: p.name, created_at: at })
  db.put('profiles', {
    id,
    curator_id: id,
    ...p,
    email_hash: 'unbound:' + id,
    state: 'draft',
    prices: '[]',
    dates: '[]',
  })
  db.run('UPDATE profiles SET team=?,starred=1 WHERE id=?', 'QA', id)
  db.put('clients', { id, name: p.name, company: 'QA', budget: 2000000, stage: 'new' })
  db.put('placements', {
    id,
    profile_id: id,
    client_id: id,
    day: '2030-01-10',
    clock: '10:00',
    minutes: 60,
    start: 1894258800000,
    finish: 1894262400000,
    campaign: 'QA',
    format: 'Клип',
    amount: 2000000,
    paid: 0,
    state: 'tentative',
    brief: '',
    note: '',
    created_at: at,
  })
  db.run(
    "UPDATE placements SET clock='11:00',start=start+3600000,finish=finish+3600000,paid=750000,state='confirmed',version=version+1 WHERE id=? AND version=1",
    id,
  )
  db.put('booking_history', {
    booking: id,
    actor: id,
    at,
    amount: 2000000,
    paid: 750000,
    state: 'confirmed',
    start: 1894262400000,
  })
  db.put('alerts', { user_id: id, event: 'booking.changed', subject: id, created_at: at })
  db.guard(
    `EXISTS(SELECT 1 FROM placements e JOIN clients c ON c.id=e.client_id JOIN profiles p ON p.id=e.profile_id
    JOIN alerts a ON a.subject=e.id JOIN booking_history h ON h.booking=e.id
    WHERE e.id=? AND e.day='2030-01-10' AND e.clock='11:00' AND p.starred=1 AND p.user_id IS NULL
    AND e.amount-e.paid=1250000 AND e.version=2 AND e.state='confirmed' AND h.start=e.start AND a.user_id=p.curator_id)`,
    id,
  )
  for (const [table, column] of [
    ['alerts', 'user_id'],
    ['booking_history', 'booking'],
    ['placements', 'id'],
    ['clients', 'id'],
    ['profiles', 'id'],
    ['members', 'id'],
  ]) {
    db.run('DELETE FROM ' + table + ' WHERE ' + column + '=?', id)
  }
  await db.commit()
  try {
    await env.BUCKET.put(key, id)
    if ((await (await env.BUCKET.get(key)).text()) !== id) throw Error('Storage')
  } finally {
    await env.BUCKET.delete(key)
  }
  return Response.json(
    { d1: true, r2: true, release: 'phase4' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
