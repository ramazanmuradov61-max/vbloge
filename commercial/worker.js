import { storageCheck } from './sites-health.js'
import { schedule } from './schedule.js'
import { admin } from './admin.js'
import { imageType } from './media.js'
import { storage, bucket, digest } from './storage.js'
import { check, str, num, uid, address, slug } from './domain.js'
import { people } from './people.js'
import { crm } from './crm.js'
import { market } from './market.js'

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const json = (data, status = 200) => Response.json(data, { status, headers })
async function readBytes(req, max) {
  check(Number(req.headers.get('content-length') || 0) <= max, 413, 'Слишком большой файл')
  const reader = req.body?.getReader(),
    chunks = []
  let size = 0
  if (reader)
    for (;;) {
      const next = await reader.read()
      if (next.done) break
      size += next.value.length
      if (size > max) {
        await reader.cancel()
        check(false, 413, 'Слишком большой запрос')
      }
      chunks.push(next.value)
    }
  const out = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}
async function resolveActor(req, db, env) {
  // These headers are trustworthy ONLY behind the official Sites dispatch.
  const subject = req.headers.get('oai-authenticated-user-id')
  if (!subject) return null
  const hash = await digest(subject)
  const row = await db.one(
    `SELECT m.id,m.name,m.buyer,m.blogger, o.slot, s.member_id AS suspended
 FROM members m LEFT JOIN platform_owner o ON m.id=o.member_id
 LEFT JOIN suspensions s ON m.id=s.member_id WHERE m.subject=?`,
    hash,
  )
  check(!row?.suspended, 403, 'Кабинет приостановлен. Обратитесь к владельцу стенда.')
  const raw = req.headers.get('oai-authenticated-user-email')
  const email = raw ? address(raw) : ''
  const eligible = !!email && !!env.OWNER_EMAIL && email === address(env.OWNER_EMAIL)
  // Contact permits bootstrap only once. Subsequent requests also require the original site-scoped subject.
  const owner = eligible && row?.slot === 1
  const permissions = [
    ...(owner ? ['crm', 'staff', 'roster', 'approve'] : []),
    ...(row?.buyer ? ['advertise'] : []),
    ...(row?.blogger ? ['respond'] : []),
  ]
  return { ...row, registered: !!row, owner, subject: hash, email, eligible, permissions }
}
async function images(ctx, req, env) {
  const { db, u, key, write, at, audit } = ctx
  const store = bucket(env)
  if (write) {
    check(u?.id, 401)
    const data = await readBytes(req, 4 * 1024 * 1024)
    const type = imageType(data)
    const id = uid(),
      object_key = uid()
    await store.write(object_key, data, type)
    db.put('portraits', { id, object_key, owner_id: u.id, created_at: at })
    audit('file.saved', id)
    try {
      await db.commit()
    } catch (e) {
      await store.remove(object_key)
      throw e
    }
    return json({ id })
  }
  const f = await db.one(
    `SELECT object_key FROM portraits f WHERE f.id=? AND (f.owner_id=? OR
 EXISTS(SELECT 1 FROM profiles p WHERE (p.photo_id=f.id OR EXISTS(SELECT 1 FROM json_each(p.data,'$.portfolio') t WHERE json_extract(t.value,'$.attachment_id')=f.id))
 AND (p.state='published' OR p.user_id=? OR ?=1))
 OR EXISTS(SELECT 1 FROM messages m JOIN offers o ON o.id=m.offer_id WHERE m.photo_id=f.id AND ? IN(o.author_id,o.buyer_id)))`,
    key,
    u?.id || null,
    u?.id || null,
    Number(!!u?.owner),
    u?.id || null,
  )
  check(f, 404, 'Фотография недоступна')
  const object = await store.read(f.object_key)
  check(object, 404, 'Фотография недоступна')
  return new Response(object.body, {
    headers: {
      ...headers,
      'Content-Type': object.httpMetadata?.contentType === 'image/jpeg' ? 'image/jpeg' : 'image/webp',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}
async function handle(req, env) {
  const url = new URL(req.url)
  if (!url.pathname.startsWith('/api/')) return new Response('Not found', { status: 404 })
  const [path, key = '', op = '', ...extra] = url.pathname.slice(5).split('/')
  check(!extra.length && ['GET', 'POST'].includes(req.method), 404, 'Раздел не найден')
  const write = req.method === 'POST',
    db = storage(env),
    at = new Date().toISOString()
  const u = await resolveActor(req, db, env)
  if (
    path === 'check-storage' &&
    !key &&
    write &&
    env.CLOSED_PILOT === '1' &&
    !u &&
    !req.headers.has('origin') &&
    req.headers.get('X-Vbloge-Check') === 'storage-v4'
  )
    return storageCheck(env)
  if (write) {
    check(req.headers.get('Origin') === url.origin, 403)
    const ip = await digest(
      req.headers.get('oai-authenticated-user-id') || req.headers.get('CF-Connecting-IP') || 'unknown',
    )
    const now = Date.now(),
      count = await db.one(
        `INSERT INTO quotas(key,count,expires) VALUES(?,1,?) ON CONFLICT(key)
    DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING count`,
        (path === 'leads' ? 'lead' : path === 'files' ? 'image' : 'write') + ip,
        now + 60000,
        now,
        now,
      )
    check(
      count.count <= (path === 'leads' ? 6 : path === 'files' ? (u?.owner ? 110 : 18) : 160),
      429,
      'Повторите через минуту',
    )
  }
  const owner = async () => (await db.one('SELECT member_id FROM platform_owner WHERE slot=1'))?.member_id
  const audit = (action, subject) => db.put('journal', { actor: u?.id || null, action, subject, at })
  const notify = (user_id, event, subject) => {
    if (user_id) db.put('alerts', { user_id, event, subject, created_at: at })
  }
  const ctx = {
    path,
    key,
    op,
    db,
    at,
    u,
    owner,
    audit,
    notify,
    write,
    query: url.searchParams,
    origin: url.origin,
  }
  if (path === 'me' && !write)
    return json(
      u
        ? {
            id: u.id,
            name: u.name,
            email: u.email,
            registered: u.registered,
            permissions: u.permissions,
            ownerSetup: !u.registered && u.eligible,
          }
        : null,
    )
  if (env.CLOSED_PILOT === '1') check(u, 401, 'Войдите в закрытый стенд')
  if (path === 'files') return images(ctx, req, env)
  if (!['register', 'leads', 'public'].includes(path)) check(u?.id, 401, 'Войдите в аккаунт')
  let b = {}
  if (write) {
    check(req.headers.get('Content-Type')?.split(';')[0] === 'application/json', 415)
    const raw = await readBytes(req, 262144)
    try {
      b = JSON.parse(new TextDecoder().decode(raw))
    } catch {
      check(false, 400, 'Неверный формат')
    }
    check(b && typeof b === 'object' && !Array.isArray(b), 400)
  }
  if (path === 'register' && write) {
    check(u && u.email, 401, 'Войдите в ChatGPT и подтвердите почту')
    check(['buyer', 'blogger'].includes(b.role) && (!u.registered || !u[b.role]), 409, 'Кабинет уже доступен')
    const id = u.id || uid()
    if (!u.registered)
      db.put('members', {
        id,
        subject: u.subject,
        name: str(b.name),
        buyer: Number(b.role === 'buyer'),
        blogger: Number(b.role === 'blogger'),
        created_at: at,
      })
    else db.run('UPDATE members SET ' + (b.role === 'buyer' ? 'buyer' : 'blogger') + '=1 WHERE id=?', id)
    if (!u.registered && u.eligible) db.put('platform_owner', { slot: 1, member_id: id })
    db.put('journal', { actor: id, action: 'account.' + b.role, subject: id, at })
    await db.commit()
    return json({ id })
  }
  const nonce = req.headers.get('Idempotency-Key')
  let receipt
  if (write && path !== 'claim' && op !== 'invite' && !['draft', 'seen'].includes(op)) {
    check(/^[\da-f-]{36}$/i.test(nonce || ''), 400, 'Нет номера операции')
    const scope = (u?.id || u?.subject || 'guest') + url.pathname
    const fingerprint = await digest(JSON.stringify(b))
    const prior = await db.one(
      'SELECT fingerprint,result FROM receipts WHERE scope=? AND nonce=?',
      scope,
      nonce,
    )
    if (prior) {
      check(prior.fingerprint === fingerprint, 409, 'Запрос изменён')
      return json(JSON.parse(prior.result))
    }
    receipt = { scope, nonce, fingerprint, created_at: at }
  }
  const platforms = (env.ALLOWED_PLATFORMS || 'vk,telegram')
    .split(',')
    .map(slug)
    .filter((s) => !['instagram', 'facebook'].includes(s))
  if (write && u?.id) db.guard('NOT EXISTS(SELECT 1 FROM suspensions WHERE member_id=?)', u.id)
  const options = { ...ctx, b, platforms }
  let result
  if (path === 'schedule') result = await schedule(options)
  else if (path === 'admin') result = await admin(options)
  else if (['public', 'people', 'claim', 'import'].includes(path)) result = await people(options)
  else if (['crm', 'leads', 'clients', 'notifications', 'read'].includes(path)) result = await crm(options)
  else result = await market(options)
  check(result !== undefined, 404, 'Раздел не найден')
  if (receipt) db.put('receipts', { ...receipt, result: JSON.stringify(result) })
  await db.commit()
  return json(result)
}
export default {
  async fetch(req, env) {
    try {
      return await handle(req, env)
    } catch (e) {
      if (e.status >= 400 && e.status <= 499) return json({ error: e.message }, e.status)
      if (/constraint|unique|mutation_guard/i.test(e.message))
        return json({ error: 'Данные изменились или запись уже существует. Обновите страницу.' }, 409)
      const ref = uid()
      console.error(JSON.stringify({ event: 'request_failed', ref }))
      return json({ error: 'Не удалось сохранить данные', ref }, 500)
    }
  },
}
