import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { accounts } from './account.js'
import { check } from '../domain.js'
import worker from '../../commercial-candidate/server/index.js'
import nodemailer from 'nodemailer'
export function open(file) {
  const sql = new DatabaseSync(file)
  sql.exec(
    'PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY);CREATE TABLE IF NOT EXISTS objects(key TEXT PRIMARY KEY,data BLOB,type TEXT)',
  )
  for (const f of readdirSync('drizzle')
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    if (sql.prepare('SELECT 1 FROM migrations WHERE name=?').get(f)) continue
    sql.exec('BEGIN IMMEDIATE')
    try {
      sql.exec(readFileSync('drizzle/' + f, 'utf8'))
      sql.prepare('INSERT INTO migrations VALUES(?)').run(f)
      sql.exec('COMMIT')
    } catch (e) {
      sql.exec('ROLLBACK')
      throw e
    }
  }
  return sql
}
export function application(sql, origin, send, owner) {
  const auth = accounts(sql, origin, send)
  const prepare = (query, args = []) => {
    const stmt = sql.prepare(query)
    return {
      bind: (...v) => prepare(query, v),
      first: () => stmt.get(...args),
      all: () => ({ results: stmt.all(...args) }),
      run: () => stmt.run(...args),
    }
  }
  const env = {
    OWNER_EMAIL: owner,
    DB: {
      prepare,
      batch(rows) {
        sql.exec('BEGIN IMMEDIATE')
        try {
          rows.forEach((x) => x.run())
          sql.exec('COMMIT')
        } catch (e) {
          sql.exec('ROLLBACK')
          throw e
        }
      },
    },
    BUCKET: {
      put: (key, data, opt) =>
        sql.prepare('INSERT INTO objects VALUES(?,?,?)').run(key, data, opt.httpMetadata.contentType),
      get(key) {
        const item = sql.prepare('SELECT data,type FROM objects WHERE key=?').get(key)
        return item && { body: item.data, httpMetadata: { contentType: item.type } }
      },
      delete: (key) => sql.prepare('DELETE FROM objects WHERE key=?').run(key),
    },
  }
  const meta = {
    'cache-control': 'private,no-store',
    'referrer-policy': 'no-referrer',
    'content-security-policy':
      "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
  }
  return async (req, ip) => {
    try {
      const url = new URL(req.url)
      check(url.origin === origin, 403)
      if (url.pathname === '/account' || url.pathname === '/login.js') {
        if (req.method === 'GET') {
          const js = url.pathname === '/login.js'
          return new Response(readFileSync(js ? 'portable/login.js' : 'portable/login.html'), {
            headers: { ...meta, 'content-type': js ? 'text/javascript' : 'text/html; charset=utf-8' },
          })
        }
        check(req.headers.get('content-type') === 'application/json', 415)
        const cookie = await auth.action(req, await req.json(), ip)
        return Response.json(
          { done: !!cookie },
          { headers: { ...meta, ...(cookie ? { 'set-cookie': cookie } : {}) } },
        )
      }
      if (url.pathname === '/signout-with-chatgpt' || url.pathname === '/signin-with-chatgpt')
        return Response.redirect(
          origin + '/account' + (url.pathname.startsWith('/signout') ? '?logout=1' : ''),
        )
      const who = auth.user(req)
      const headers = new Headers({ 'CF-Connecting-IP': ip })
      for (const name of ['origin', 'content-type', 'idempotency-key'])
        if (req.headers.has(name)) headers.set(name, req.headers.get(name))
      if (who) {
        headers.set('oai-authenticated-user-id', 'email:' + who.id)
        headers.set('oai-authenticated-user-email', who.email)
      }
      if (!who && req.method !== 'GET') check(false, 401, 'Войдите в аккаунт')
      const r = await worker.fetch(
        new Request(url, { method: req.method, headers, body: req.body, duplex: 'half' }),
        env,
      )
      if (url.pathname === '/')
        return new Response(
          (await r.text()).replace('<head>', '<head><meta name="independent" content="yes">'),
          { headers: r.headers },
        )
      return r
    } catch (err) {
      return Response.json(
        { error: err.status ? err.message : 'Ошибка сервера' },
        { status: err.status || 500, headers: meta },
      )
    }
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  process.umask(0o077)
  const { ORIGIN, DB_FILE, OWNER_EMAIL, SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = process.env
  if (
    !DB_FILE ||
    !ORIGIN ||
    new URL(ORIGIN).origin !== ORIGIN ||
    (!ORIGIN.startsWith('https://') && new URL(ORIGIN).hostname !== '127.0.0.1')
  )
    throw Error('Configure ORIGIN and DB_FILE')
  const smtp =
    SMTP_HOST &&
    nodemailer.createTransport({
      host: SMTP_HOST,
      port: 465,
      secure: true,
      auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
    })
  const serve = application(
    open(DB_FILE),
    ORIGIN,
    smtp &&
      ((to, url, kind) =>
        smtp.sendMail({
          from: SMTP_USER,
          to,
          subject: 'vbloge · ' + (kind === 'reset' ? 'Смена пароля' : 'Подтверждение почты'),
          text: 'Ссылка действует 30 минут. Если вы не запрашивали письмо, проигнорируйте его.\n' + url,
        })),
    OWNER_EMAIL,
  )
  server(serve, () => ORIGIN).listen(Number(process.env.PORT || 3000), '127.0.0.1')
}
export function server(serve, origin) {
  return createServer(async (req, res) => {
    try {
      const chunks = []
      let size = 0
      for await (const c of req) {
        if ((size += c.length) > (req.url.startsWith('/account') ? 4096 : 4194304))
          return res.writeHead(413).end()
        chunks.push(c)
      }
      const r = await serve(
        new Request(new URL(req.url, origin()), {
          headers: req.headers,
          method: req.method,
          body: size ? Buffer.concat(chunks) : undefined,
        }),
        req.socket.remoteAddress,
      )
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(Buffer.from(await r.arrayBuffer()))
    } catch {
      res.writeHead(400).end()
    }
  })
}
