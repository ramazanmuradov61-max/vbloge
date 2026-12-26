import { uid, check, str, num, date, today } from './domain.js'
const stages = [
  'new',
  'contact',
  'discussion',
  'selection',
  'sent',
  'agreement',
  'payment',
  'active',
  'done',
  'repeat',
  'lost',
]
const optional = (v) => str(v || '', 800, false)
export async function crm({ path, key, op, db, at, u, owner, audit, notify, write, b, query }) {
  if (path === 'leads' && write && !key) {
    const assignee = await owner()
    check(assignee, 422, 'Приём обращений ещё не открыт')
    check(
      !b.fax &&
        ['managed', 'self', 'open', 'blogger'].includes(b.kind) &&
        /^(?:\+?[\d ()-]{7,30}|[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(b.contact),
      422,
      'Проверьте контакт',
    )
    const id = uid()
    if (b.desired_date) check(date(b.desired_date) >= today(), 422, 'Выберите будущую дату')
    db.put('leads', {
      id,
      name: str(b.name),
      contact: str(b.contact),
      company: str(b.company),
      city: str(b.city),
      kind: b.kind,
      product: str(b.product, 800),
      budget: num(b.budget),
      desired_date: b.desired_date || null,
      wishes: optional(b.wishes),
      created_at: at,
    })
    audit('lead.created', id)
    notify(assignee, 'lead.new', id)
    return { ok: true }
  }
  check(u?.id, 401)
  if (path === 'notifications' && !write)
    return db.all('SELECT * FROM alerts WHERE user_id=? ORDER BY id DESC LIMIT 100', u.id)
  if (path === 'read' && write) {
    db.run('UPDATE alerts SET read_at=? WHERE user_id=? AND id=?', at, u.id, num(b.id, 1))
    return { ok: true }
  }
  check(u.owner)
  if (path === 'crm' && !write) {
    const term = optional(query.get('q')).toLocaleLowerCase('ru'),
      stage = query.get('stage') || 'all'
    const clients = await db.all(
      "SELECT * FROM clients WHERE (?='all' OR stage=?) ORDER BY next_contact IS NULL,next_contact",
      stage,
      stage,
    )
    return {
      clients: clients.filter((c) =>
        [c.name, c.company, c.contact, c.city].join(' ').toLocaleLowerCase('ru').includes(term),
      ),
      leads: await db.all('SELECT * FROM leads WHERE handled_at IS NULL ORDER BY created_at DESC'),
      pending: await db.all("SELECT id,name,claimed_at FROM profiles WHERE state='pending'"),
      managers: [{ id: u.id, name: u.name }],
      events: await db.all(
        'SELECT j.action,j.at,m.name FROM journal j LEFT JOIN members m ON m.id=j.actor ORDER BY j.id DESC LIMIT 30',
      ),
    }
  }
  if (path === 'leads' && write && op === 'convert') {
    const l = check(
      await db.one('SELECT * FROM leads WHERE id=? AND handled_at IS NULL', key),
      409,
      'Обращение уже обработано',
    )
    check(l.kind !== 'blogger')
    const id = uid()
    db.put('clients', {
      id,
      lead_id: key,
      name: l.name,
      company: l.company,
      city: l.city,
      contact: l.contact,
      budget: l.budget,
      stage: 'new',
      source: l.kind,
      task: 'Первый контакт',
      next_contact: at,
    })
    db.put('client_notes', {
      client_id: id,
      author: u.id,
      body: [l.product, l.wishes].join('\n'),
      created_at: at,
    })
    db.run('UPDATE leads SET handled_at=? WHERE id=?', at, key)
    audit('lead.convert', id)
    return { id }
  }
  if (path === 'clients' && !write && key) {
    const c = check(await db.one('SELECT * FROM clients WHERE id=?', key), 404, 'Клиент не найден')
    return {
      ...c,
      notes: await db.all(
        'SELECT n.body,n.created_at,m.name FROM client_notes n JOIN members m ON m.id=n.author WHERE client_id=? ORDER BY n.id DESC',
        key,
      ),
    }
  }
  if (path === 'clients' && write) {
    const id = b.id ? str(b.id, 36) : uid()
    check(stages.includes(b.stage), 422)
    if (b.next_contact) check(Number.isFinite(Date.parse(b.next_contact)), 422)
    const data = {
      name: str(b.name),
      company: str(b.company),
      city: str(b.city),
      contact: str(b.contact),
      industry: optional(b.industry),
      categories: optional(b.categories),
      source: optional(b.source),
      budget: num(b.budget),
      stage: b.stage,
      task: optional(b.task),
      next_contact: b.next_contact ? new Date(b.next_contact).toISOString() : null,
    }
    if (b.id) {
      db.guard('EXISTS(SELECT 1 FROM clients WHERE id=? AND version=?)', id, num(b.version, 1))
      db.run(
        'UPDATE clients SET ' +
          Object.keys(data)
            .map((k) => k + '=?')
            .join(',') +
          ',version=version+1 WHERE id=?',
        ...Object.values(data),
        id,
      )
    } else db.put('clients', { id, ...data })
    if (b.note)
      db.put('client_notes', { client_id: id, author: u.id, body: str(b.note, 2000), created_at: at })
    audit('client.saved', id)
    return { id }
  }
}
