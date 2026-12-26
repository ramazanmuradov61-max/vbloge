import { check, num, str, date, uid, list } from './domain.js'
export const offsets = [48, 24, 3, 1, 0]
export async function schedule({ db, u, b, key, write, notify, audit, at }) {
  if (!write) {
    const events = await db.all(
      'SELECT e.*,p.name AS author,c.company AS customer FROM placements e JOIN profiles p ON p.id=e.profile_id LEFT JOIN clients c ON c.id=e.client_id WHERE ?=1 OR p.user_id=? ORDER BY start',
      Number(u.owner),
      u.id,
    )
    if (!u.owner)
      for (const e of events) {
        delete e.note
        delete e.paid
        delete e.client_id
        delete e.customer
      }
    const publishers = await db.all(
      "SELECT id,name,handle,dates FROM profiles WHERE (?=1 OR user_id=?) AND state<>'archived' ORDER BY name",
      Number(u.owner),
      u.id,
    )
    const clients = u.owner ? await db.all('SELECT id,company FROM clients ORDER BY company') : []
    const prefs = await db.one('SELECT * FROM reminder_settings WHERE user_id=?', u.id)
    const deals = await db.all(
      'SELECT d.id,d.due,d.state,d.profile_id,p.name AS author,c.title,o.format,m.name AS buyer FROM deals d JOIN offers o ON o.id=d.id JOIN campaigns c ON c.id=d.campaign_id JOIN profiles p ON p.id=d.profile_id JOIN members m ON m.id=c.buyer_id WHERE ?=1 OR o.author_id=? OR o.buyer_id=?',
      Number(u.owner),
      u.id,
      u.id,
    )
    return {
      events,
      publishers,
      clients,
      deals,
      hours: prefs ? JSON.parse(prefs.hours) : offsets,
      morning: prefs?.morning ?? Number(u.owner),
    }
  }
  if (key === 'refresh') return refreshInbox(db, u, at)
  if (key === 'prefs') {
    const hours = list(b.hours, 5)
    check(hours.every((h) => offsets.includes(h)))
    db.run(
      'INSERT OR REPLACE INTO reminder_settings VALUES(?,?,?)',
      u.id,
      JSON.stringify(hours),
      Number(!!b.morning),
    )
    return { ok: true }
  }
  check(u.owner)
  if (key === 'group') {
    const ids = list(b.ids, 100)
    check(ids.length > 0, 422, 'Выберите блогеров')
    const where = ' WHERE id IN (SELECT value FROM json_each(?))'
    if (typeof b.star === 'boolean')
      db.run('UPDATE profiles SET starred=?' + where, Number(b.star), JSON.stringify(ids))
    else db.run('UPDATE profiles SET team=?' + where, str(b.team, 60, false), JSON.stringify(ids))
    audit('profile.group', uid())
    return { ok: true }
  }
  const old = key ? check(await db.one('SELECT * FROM placements WHERE id=?', key), 404) : null
  if (old) {
    check(old.profile_id === b.profile_id && old.version === b.version, 409, 'Обновите запись')
    db.guard('EXISTS(SELECT 1 FROM placements WHERE id=? AND version=?)', key, b.version)
  }
  const p = check(
    await db.one('SELECT id,user_id FROM profiles WHERE id=? AND state<>?', str(b.profile_id), 'archived'),
    422,
    'Выберите активную карточку',
  )
  const block = b.state === 'blocked'
  check(
    ['blocked', 'tentative', 'payment', 'confirmed', 'review', 'waiting', 'published', 'cancelled'].includes(
      b.state,
    ),
    422,
  )
  const client = block || (old?.state === 'blocked' && b.state === 'cancelled') ? null : str(b.client_id)
  if (client) check(await db.one('SELECT id FROM clients WHERE id=?', client), 422, 'Выберите клиента')
  const day = date(b.day),
    clock = block ? '00:00' : str(b.clock)
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(clock), 422)
  const minutes = block ? 1440 : num(b.minutes ?? 60, 1, 1440)
  const amount = block ? 0 : num(b.amount),
    paid = block ? 0 : num(b.paid, 0, amount)
  const count = old ? 1 : num(b.count ?? 1, 1, 10)
  const interval = num(b.interval ?? 7, 1, 365)
  const start0 = Date.parse(day + 'T' + clock + ':00+03:00')
  const ids = []
  for (let i = 0; i < count; i++) {
    const id = key || uid(),
      start = start0 + 86400000 * interval * i,
      finish = start + minutes * 60000
    const fields = {
      profile_id: p.id,
      client_id: client,
      day: new Date(start + 10800000).toISOString().slice(0, 10),
      clock,
      minutes,
      start,
      finish,
      campaign: block ? 'Закрытая дата' : str(b.campaign || b.format),
      format: block ? 'Выходной' : str(b.format),
      amount,
      paid,
      state: b.state,
      brief: str(b.brief || '', 3000, false),
      note: str(b.note || '', 1000, false),
    }
    if (b.state !== 'cancelled') {
      const conflict =
        "SELECT 1 FROM placements WHERE profile_id=? AND id<>? AND state<>'cancelled' AND start<? AND finish>?"
      const args = [p.id, id, finish, start]
      check(!(await db.one(conflict, ...args)), 409, 'Это время уже занято. Выберите другой интервал.')
      db.guard('NOT EXISTS(' + conflict + ')', ...args)
    }
    if (old)
      db.run(
        'UPDATE placements SET ' +
          Object.keys(fields)
            .map((k) => k + '=?')
            .join(',') +
          ',version=version+1 WHERE id=?',
        ...Object.values(fields),
        id,
      )
    else db.put('placements', { id, ...fields, created_at: at })
    db.put('booking_history', { booking: id, actor: u.id, at, amount, paid, state: b.state, start })
    const event = old ? 'booking.changed' : 'booking.new'
    notify(u.id, event, id)
    if (p.user_id && p.user_id !== u.id) notify(p.user_id, event, id)
    audit(event, id)
    ids.push(id)
  }
  return { id: ids[0], ids }
}

// Sites has no process timer. Refresh only the authenticated owner's inbox on visits.
async function refreshInbox(db, u, at) {
  check(u.owner)
  const now = Date.parse(at)
  const local = new Date(now + 10800000).toISOString()
  const settings = await db.one('SELECT * FROM reminder_settings WHERE user_id=?', u.id)
  const hours = settings ? JSON.parse(settings.hours) : offsets
  const rows = await db.all(
    "SELECT id,day,start,paid,amount FROM placements WHERE state NOT IN ('cancelled','published','blocked') AND start<=? ORDER BY start DESC",
    now + 48 * 3600000,
  )
  const entries = []
  if ((settings?.morning ?? 1) && local.slice(11, 13) >= '09') {
    const day = local.slice(0, 10)
    const today = rows.filter((e) => e.day === day)
    entries.push([
      'morning',
      day,
      'Размещений сегодня · ' +
        today.length +
        ' · без полной оплаты ' +
        today.filter((e) => e.paid < e.amount).length,
    ])
  }
  for (const e of rows) {
    const h = offsets.filter((v) => e.start - now <= v * 3600000).at(-1)
    if (hours.includes(h)) entries.push(['booking.' + h, e.id + ':' + e.start, e.id])
  }
  const queue = entries.map(([event, key, subject]) => ({
    event,
    key: u.id + ':' + event + ':' + key,
    subject,
  }))
  for (let i = 0; i < queue.length; i += 100) {
    const chunk = JSON.stringify(queue.slice(i, i + 100))
    const pending =
      " FROM json_each(?) j WHERE NOT EXISTS(SELECT 1 FROM reminder_log r WHERE r.key=json_extract(j.value,'$.key'))"
    db.run(
      "INSERT INTO alerts(user_id,event,subject,created_at) SELECT ?,json_extract(j.value,'$.event'),json_extract(j.value,'$.subject'),?" +
        pending,
      u.id,
      at,
      chunk,
    )
    db.run(
      "INSERT OR IGNORE INTO reminder_log(key,created_at) SELECT json_extract(j.value,'$.key'),? FROM json_each(?) j",
      at,
      chunk,
    )
  }
  return { ok: true }
}
