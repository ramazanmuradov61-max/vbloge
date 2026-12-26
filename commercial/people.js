import {
  uid,
  check,
  str,
  num,
  list,
  slug,
  address,
  date,
  priceList,
  profile,
  visible,
  today,
} from './domain.js'
import { digest } from './storage.js'

function accounts(db, pid, fields) {
  db.run('DELETE FROM accounts WHERE profile_id=?', pid)
  for (const a of JSON.parse(fields.data).accounts)
    db.put('accounts', { platform: a.platform, handle: a.handle, profile_id: pid })
}
function validateImages(db, u, fields, p) {
  const old = p ? [p.photo_id, ...JSON.parse(p.data).portfolio.map((x) => x.attachment_id)] : []
  const ids = [fields.photo_id, ...JSON.parse(fields.data).portfolio.map((x) => x.attachment_id)].filter(
    (x) => x && !old.includes(x),
  )
  if (ids.length)
    db.guard(
      'SELECT count(*)=? FROM portraits WHERE owner_id=? AND id IN (' + ids.map(() => '?').join(',') + ')',
      ids.length,
      u.id,
      ...ids,
    )
}
const calendar = (v) => [...new Set(list(v, 365).map(date))].sort()
async function create({ db, u, audit, at, notify, owner }, d, self, leadId) {
  check(self ? u.blogger : u.owner)
  const id = uid()
  const fields = profile(
    self
      ? d
      : {
          ...d,
          handle: d.handle || 'creator-' + id.slice(0, 12),
          city: d.city || '—',
          region: d.region || '—',
          category: d.category || '—',
        },
  )
  const email_hash = !self && !d.email ? 'unbound:' + id : await digest(address(self ? u.email : d.email))
  validateImages(db, u, fields)
  db.put('profiles', {
    id,
    ...fields,
    email_hash,
    user_id: self ? u.id : null,
    curator_id: u.id,
    prices: JSON.stringify(priceList(d.prices || [])),
    dates: JSON.stringify(calendar(d.dates || [])),
    contacts: self ? '' : str(d.contacts || '', 1000, false),
    notes: self ? '' : str(d.notes || '', 2000, false),
    state: self ? 'pending' : 'draft',
    claimed_at: self ? at : null,
  })
  accounts(db, id, fields)
  if (leadId && !self) {
    db.guard("EXISTS(SELECT 1 FROM leads WHERE id=? AND kind='blogger' AND handled_at IS NULL)", leadId)
    db.run('UPDATE leads SET handled_at=? WHERE id=?', at, leadId)
  }
  audit(self ? 'profile.self' : 'profile.draft', id)
  if (self) notify(await owner(), 'profile.claimed', id)
  return { id }
}
async function preview(ctx) {
  const { db, b, u } = ctx
  check(u.owner)
  const [head, ...lines] = b.records
    ? ['name,handle,email,city,region,category', ...list(b.records, 100)]
    : str(b.csv, 32000)
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
  const columns = 'name,handle,email,city,region,category'
  check(
    head === columns && lines.length > 0 && lines.length <= 100,
    422,
    'Нужен заголовок ' + columns + ' и до 100 строк',
  )
  const seen = new Set(),
    rows = [],
    records = []
  for (const [i, line] of lines.entries()) {
    const parts =
      typeof line === 'string'
        ? line.split(',').map((t) => t.trim())
        : columns.split(',').map((k) => line?.[k])
    const row = { line: i + 2, name: parts[0] }
    try {
      check(
        parts.length === 6 && (typeof line !== 'string' || !line.includes('"')),
        422,
        'Нужны шесть простых полей без кавычек',
      )
      const record = Object.fromEntries(columns.split(',').map((k, j) => [k, parts[j]]))
      if (b.records) {
        const number = (k) => {
          check(line[k], 422, 'Нет поля ' + k)
          return Number(String(line[k]).replace(',', '.'))
        }
        if (line.photo_id) record.photo_id = line.photo_id
        if (line.platform) {
          const platform = slug(line.platform),
            handle = slug(line.nickname || record.handle)
          check(ctx.platforms.includes(platform), 422, 'Недоступная площадка')
          const social = platform + ':' + handle
          check(
            !seen.has(social) &&
              !(await db.one(
                'SELECT profile_id FROM accounts WHERE platform=? AND handle=?',
                platform,
                handle,
              )),
            409,
            'Повтор аккаунта',
          )
          seen.add(social)
          record.accounts = [
            {
              platform,
              handle,
              followers: number('followers'),
              reach: number('reach'),
              views: number('views'),
              likes: number('likes'),
              comments: number('comments'),
              er: number('er'),
              source: line.source,
              measured_on: line.measured_on,
            },
          ]
          if (line.price || line.format) {
            check(/^\d+([.,]\d{1,2})?$/.test(line.price), 422, 'Проверьте цену в рублях')
            record.prices = priceList([
              { platform, format: line.format, price: Math.round(number('price') * 100) },
            ])
          }
        } else
          check(
            ![
              'price',
              'format',
              'followers',
              'nickname',
              'reach',
              'views',
              'likes',
              'comments',
              'er',
              'source',
              'measured_on',
            ].some((k) => line[k]),
            422,
            'Укажите площадку',
          )
      }
      const { handle } = profile(record),
        hash = record.email ? await digest(address(record.email)) : 'unbound:' + uid()
      check(
        !seen.has('@' + handle) &&
          !seen.has(hash) &&
          !(await db.one('SELECT 1 FROM profiles WHERE handle=? OR email_hash=?', handle, hash)),
        409,
        'Повтор ника или контакта',
      )
      seen.add('@' + handle)
      seen.add(hash)
      records.push(record)
    } catch (e) {
      if (!e.status) throw e
      row.error = e.message
    }
    rows.push(row)
  }
  if (b.confirm === true) {
    check(rows.length === records.length, 409, 'Исправьте ошибки')
    check(records.length <= 12, 422, 'Подтверждайте по 12 строк')
    for (const record of records) await create(ctx, record, false)
  }
  return { rows, imported: b.confirm ? records.length : 0 }
}
export async function people(ctx) {
  const { path, key, op, db, at, u, owner, audit, notify, write, b, origin } = ctx
  if (path === 'public') {
    check(!write, 405)
    if (!key)
      return (
        await db.all(
          "SELECT p.*, (SELECT json_group_array(day) FROM placements WHERE profile_id=p.id AND state<>'cancelled') AS busy FROM profiles p WHERE state='published' ORDER BY name LIMIT 400",
        )
      ).map((p) => visible(p))
    const p = await db.one("SELECT * FROM profiles WHERE handle=? AND state='published'", slug(key))
    check(p, 404, 'Профиль закрыт')
    const reviews = await db.all(
      `SELECT r.rating,r.body FROM reviews r JOIN deals d ON d.id=r.deal_id JOIN offers o ON o.id=d.id
    WHERE d.profile_id=? AND r.actor=o.buyer_id AND d.state='completed'`,
      p.id,
    )
    return { ...visible(p), reviews, own: p.user_id === u?.id }
  }
  if (path === 'import' && write) return preview(ctx)
  if (path === 'claim' && write) {
    check(b.ownership === true && u.email)
    const token = await digest(str(b.token, 90)),
      email = await digest(u.email)
    const p = await db.one(
      "SELECT p.* FROM profiles p JOIN invites i ON i.profile_id=p.id WHERE i.token=? AND (p.email_hash=? OR p.email_hash LIKE 'unbound:%')",
      token,
      email,
    )
    check(p && p.state === 'pending' && !p.user_id, 409, 'Проверьте ссылку и почту приглашённого аккаунта')
    db.guard(
      `EXISTS(SELECT 1 FROM invites i JOIN profiles p ON i.profile_id=p.id WHERE i.token=? AND i.expires>?
    AND i.used_at IS NULL AND (p.email_hash=? OR p.email_hash LIKE 'unbound:%') AND p.user_id IS NULL AND p.state='pending')`,
      token,
      Date.now(),
      email,
    )
    db.run('UPDATE invites SET used_at=? WHERE token=?', at, token)
    if (p.email_hash.startsWith('unbound:')) {
      check(!u.owner, 403)
      db.put('claim_requests', { profile_id: p.id, applicant: u.id, email: u.email, created_at: at })
      notify(p.curator_id, 'profile.request', p.id)
      audit('profile.request', p.id)
      return { pending: true }
    }
    db.run('UPDATE profiles SET user_id=?,claimed_at=?,version=version+1 WHERE id=?', u.id, at, p.id)
    db.run('UPDATE members SET blogger=1 WHERE id=?', u.id)
    audit('profile.claimed', p.id)
    notify(p.curator_id, 'profile.claimed', p.id)
    return { id: p.id }
  }
  check(path === 'people', 404)
  if (!key) {
    if (write) return create(ctx, b, b.self === true, b.lead_id || null)
    const data = await db.all(
      `SELECT p.*, (SELECT json_group_array(day) FROM placements WHERE profile_id=p.id AND state<>'cancelled') AS busy FROM profiles p WHERE user_id=? OR ?=1 OR state='published' ORDER BY user_id=? DESC,name`,
      u.id,
      Number(u.owner),
      u.id,
    )
    return data.map((p) => ({
      ...visible(p),
      own: p.user_id === u.id,
      ...(p.user_id === u.id ? { claimed: true, shared: p.shared } : {}),
      ...(u.owner ? { team: p.team, starred: p.starred, claimed: !!p.user_id, shared: p.shared } : {}),
    }))
  }
  const p = check(await db.one('SELECT * FROM profiles WHERE id=?', key), 404, 'Автор не найден')
  const own = p.user_id === u.id,
    editable = own || (u.owner && (!p.user_id || p.shared === 1))
  check(own || u.owner)
  if (!write)
    return {
      ...visible(p, true),
      own,
      claimed: !!p.user_id,
      shared: p.shared,
      request: u.owner ? await db.one('SELECT * FROM claim_requests WHERE profile_id=?', key) : null,
      publication: !!p.publication_at,
      rights: editable ? { edit: true, pricing: true, calendar: true } : {},
      ...(u.owner ? { contacts: p.contacts, notes: p.notes } : {}),
    }
  check(p.state !== 'archived', 409, 'Профиль в архиве')
  check(p.version === b.version, 409, 'Обновите карточку')
  db.guard('EXISTS(SELECT 1 FROM profiles WHERE id=? AND version=?)', key, b.version)
  if (op === 'approve' || op === 'reject') {
    check(u.owner && !p.user_id)
    const a = check(
      await db.one('SELECT * FROM claim_requests WHERE profile_id=? AND applicant=?', key, str(b.applicant)),
      409,
    )
    db.guard(
      'EXISTS(SELECT 1 FROM claim_requests WHERE profile_id=? AND applicant=? AND created_at=?)',
      key,
      a.applicant,
      a.created_at,
    )
    if (op === 'approve') {
      db.run(
        'UPDATE profiles SET user_id=?,email_hash=?,claimed_at=?,version=version+1 WHERE id=?',
        a.applicant,
        await digest(a.email),
        at,
        key,
      )
      db.run('UPDATE members SET blogger=1 WHERE id=?', a.applicant)
      notify(a.applicant, 'profile.claimed', key)
    } else db.run("UPDATE profiles SET state='draft',version=version+1 WHERE id=?", key)
    db.run('DELETE FROM claim_requests WHERE profile_id=?', key)
    audit('profile.' + op, key)
    return { id: key }
  }
  if (op === 'sharing') {
    check(own && typeof b.enabled === 'boolean')
    db.run('UPDATE profiles SET shared=?,version=version+1 WHERE id=?', Number(b.enabled), key)
    audit('profile.sharing', key)
    return { id: key }
  }
  if (op === 'invite') {
    db.run('DELETE FROM claim_requests WHERE profile_id=?', key)
    check(u.owner && !p.user_id && ['pending', 'draft'].includes(p.state))
    const raw = uid() + uid()
    db.run('DELETE FROM invites WHERE profile_id=?', key)
    db.put('invites', { profile_id: key, token: await digest(raw), expires: Date.now() + 172800000 })
    db.run("UPDATE profiles SET state='pending',version=version+1 WHERE id=?", key)
    audit('profile.invite', key)
    return { url: origin + '/#claim=' + raw }
  }
  check(op === 'change')
  const d = b.value
  switch (b.action) {
    case 'edit': {
      check(editable)
      const f = profile(d)
      validateImages(db, u, f, p)
      accounts(db, key, f)
      db.run(
        `UPDATE profiles SET name=?,handle=?,city=?,region=?,category=?,photo_id=?,data=?,
    publication_at=NULL,state=CASE WHEN user_id IS NOT NULL THEN 'pending' ELSE state END WHERE id=?`,
        f.name,
        f.handle,
        f.city,
        f.region,
        f.category,
        f.photo_id,
        f.data,
        key,
      )
      break
    }
    case 'pricing':
      check(editable)
      const prices = priceList(d)
      if (p.state === 'published')
        check(
          prices.length &&
            prices.every(
              (r) =>
                ctx.platforms.includes(r.platform) &&
                JSON.parse(p.data).accounts.some((a) => a.platform === r.platform),
            ),
          422,
          'Добавьте площадку или снимите профиль с публикации перед удалением прайса',
        )
      db.run('UPDATE profiles SET prices=? WHERE id=?', JSON.stringify(prices), key)
      break
    case 'calendar':
      check(editable)
      db.run('UPDATE profiles SET dates=? WHERE id=?', JSON.stringify(calendar(d)), key)
      break
    case 'publish': {
      check(own && b.authorized === true)
      check(![p.region, p.city, p.category].includes('—'), 422, 'Заполните регион, город и тематику')
      check(
        JSON.parse(p.data).accounts.length &&
          JSON.parse(p.prices).length &&
          JSON.parse(p.prices).every(
            (r) =>
              ctx.platforms.includes(r.platform) &&
              JSON.parse(p.data).accounts.some((a) => a.platform === r.platform),
          ),
        422,
        'Укажите статистику и цену для каждой выбранной площадки',
      )
      db.run("UPDATE profiles SET publication_at=?,state='published' WHERE id=?", at, key)
      break
    }
    case 'pause':
    case 'archive':
      check(own || (u.owner && (!p.user_id || b.action === 'pause')))
      if (b.action === 'archive') {
        const active =
          "SELECT 1 FROM placements WHERE profile_id=? AND state NOT IN ('cancelled','published','blocked')"
        check(!(await db.one(active, key)), 409, 'Закройте активные размещения перед архивацией')
        db.guard('NOT EXISTS(' + active + ')', key)
      }
      db.run(
        'UPDATE profiles SET state=?,publication_at=NULL WHERE id=?',
        b.action === 'pause' ? 'paused' : 'archived',
        key,
      )
      db.run('DELETE FROM claim_requests WHERE profile_id=?', key)
      db.run('DELETE FROM invites WHERE profile_id=?', key)
      break
    default:
      check(false, 422)
  }
  db.run('UPDATE profiles SET version=version+1 WHERE id=?', key)
  audit('profile.' + b.action, key)
  const target = own ? await owner() : p.user_id
  if (target && target !== u.id) notify(target, 'profile.' + b.action, key)
  return { id: key }
}
