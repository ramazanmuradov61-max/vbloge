import { offsets } from '../schedule.js'
export function tick(db, now = Date.now()) {
  const q = (s) => db.prepare(s)
  const at = new Date(now).toISOString()
  const day = new Date(now + 10800000).toISOString()
  const owner = q('SELECT member_id FROM platform_owner WHERE slot=1').get()?.member_id
  const prefs = new Map(
    q('SELECT * FROM reminder_settings')
      .all()
      .map((r) => [r.user_id, r]),
  )
  const send = (user, event, subject, key) => {
    if (q('INSERT OR IGNORE INTO reminder_log VALUES(?,?)').run([user, event, key].join(':'), at).changes)
      q('INSERT INTO alerts(user_id,event,subject,created_at) VALUES(?,?,?,?)').run(user, event, subject, at)
  }
  db.exec('BEGIN IMMEDIATE')
  try {
    const active = q(
      "SELECT e.id,e.start,e.day,e.paid,e.amount,p.user_id FROM placements e JOIN profiles p ON e.profile_id=p.id WHERE e.state NOT IN ('cancelled','published','blocked') AND e.start<=?",
    ).all(now + 48 * 3600000)
    const deals = q(
      "SELECT d.id,d.due day,o.author_id user_id,o.buyer_id FROM deals d JOIN offers o ON o.id=d.id WHERE d.state IN ('preparing','creative','revision','approved')",
    )
      .all()
      .map((row) => ({ ...row, start: Date.parse(row.day + 'T23:59:59+03:00') }))
      .filter((e) => e.start <= now + 48 * 3600000)
    for (const e of [...active, ...deals]) {
      const delta = (e.start - now) / 3600000
      const h = offsets.filter((v) => delta <= v).at(-1)
      for (const user of new Set([owner, e.user_id, e.buyer_id].filter(Boolean))) {
        if (JSON.parse(prefs.get(user)?.hours ?? JSON.stringify(offsets)).includes(h))
          send(user, (e.buyer_id ? 'deadline.' : 'booking.') + h, e.id, e.id + ':' + e.start)
      }
    }
    if (owner && (prefs.get(owner)?.morning ?? 1) && day.slice(11, 13) >= '09') {
      const today = [...active, ...deals].filter((e) => e.day === day.slice(0, 10))
      send(
        owner,
        'morning',
        'Сегодня ' +
          today.length +
          ' размещений, ручных заказов без полной оплаты ' +
          today.filter((e) => e.paid < e.amount).length,
        day.slice(0, 10),
      )
    }
    db.exec('COMMIT')
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
