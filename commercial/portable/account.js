import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto'
import { promisify } from 'node:util'
import { address, check } from '../domain.js'
const random = () => randomBytes(32).toString('hex')
const digest = (s) => createHash('sha256').update(s).digest('hex')
const derive = (pw, salt) =>
  promisify(scrypt)(pw, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 })
const ttl = 7 * 86400
export function accounts(db, origin, send, telegram, owner) {
  db.exec(`CREATE TABLE IF NOT EXISTS identities(id TEXT PRIMARY KEY,email TEXT UNIQUE,salt TEXT,secret BLOB);
CREATE TABLE IF NOT EXISTS proofs(token TEXT PRIMARY KEY,email TEXT UNIQUE,kind TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,identity TEXT REFERENCES identities(id),expires INTEGER);`)
  const sql = (s) => db.prepare(s)
  const cookie = origin.startsWith('https:') ? '__Host-vbloge' : 'local_session'
  const sid = (req) =>
    digest(
      req.headers
        .get('cookie')
        ?.split(/; */)
        .find((v) => v.startsWith(cookie + '='))
        ?.slice(cookie.length + 1) || '',
    )
  const set = (value) =>
    cookie +
    '=' +
    value +
    '; Path=/; SameSite=Lax; HttpOnly; Max-Age=' +
    (value ? ttl : 0) +
    (cookie.startsWith('__Host') ? '; Secure' : '')
  let pending = 0
  return {
    user: (req) =>
      sql('SELECT id,email FROM identities JOIN sessions ON identity=id WHERE token=? AND expires>?').get(
        sid(req),
        Date.now(),
      ),
    async action(req, body, ip) {
      check(req.method === 'POST' && req.headers.get('origin') === origin, 403)
      const { action, password, token } = body
      if (action === 'logout') {
        sql('DELETE FROM sessions WHERE token=?').run(sid(req))
        return set('')
      }
      const now = Date.now()
      const limit = (v, n) => {
        const count = sql(
          'INSERT INTO quotas(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count',
        ).get('auth:' + digest(v), now + 900000, now, now)
        check(count.count <= n, 429, 'Попробуйте позже')
      }
      limit(ip, 50)
      sql('DELETE FROM sessions WHERE expires<=?').run(now)
      sql('DELETE FROM proofs WHERE expires<=?').run(now)
      if (action === 'signup' || action === 'reset') {
        check(send, 503, 'Отправка почты пока не настроена')
        const email = address(body.email)
        check(/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(email), 422, 'Проверьте почту')
        limit('mail:' + email, 4)
        const exists = sql('SELECT id FROM identities WHERE email=?').get(email)
        if (!!exists === (action === 'reset')) {
          const code = random()
          sql('INSERT OR REPLACE INTO proofs VALUES(?,?,?,?)').run(digest(code), email, action, now + 1800000)
          await send(
            email,
            origin + '/account#' + code + (/^[a-f0-9-]{72}$/.test(body.invite) ? '~' + body.invite : ''),
            action,
          )
        }
        return
      }
      if (action === 'telegram') {
        const email = address(body.email)
        limit('telegram:' + email, 8)
        const row = sql('SELECT id FROM identities WHERE email=?').get(email)
        check(
          row &&
            email !== owner?.trim().toLowerCase() &&
            typeof password === 'string' &&
            /^[a-f0-9]{16}$/.test(password) &&
            telegram?.consume(digest('email:' + row.id), password),
          401,
          'Проверьте почту и код Telegram',
        )
        const session = random()
        sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(session), row.id, now + ttl * 1000)
        return set(session)
      }
      check(
        ['login', 'confirm'].includes(action) &&
          typeof password === 'string' &&
          password.length >= 12 &&
          password.length <= 128,
        422,
        'Пароль от 12 до 128 символов',
      )
      check(pending < 2, 429, 'Повторите через несколько секунд')
      pending++
      try {
        let id
        if (action === 'confirm') {
          check(typeof token === 'string' && token.length === 64, 400)
          const salt = random(),
            hash = await derive(password, salt)
          db.exec('BEGIN IMMEDIATE')
          try {
            const proof = sql('DELETE FROM proofs WHERE token=? AND expires>? RETURNING *').get(
              digest(token),
              Date.now(),
            )
            check(proof, 409, 'Ссылка недействительна или устарела')
            if (proof.kind === 'signup') {
              id = random()
              sql('INSERT INTO identities VALUES(?,?,?,?)').run(id, proof.email, salt, hash)
            } else {
              id = sql('UPDATE identities SET salt=?,secret=? WHERE email=? RETURNING id').get(
                salt,
                hash,
                proof.email,
              ).id
              sql('DELETE FROM sessions WHERE identity=?').run(id)
              if (telegram) {
                const user = sql('SELECT id FROM members WHERE subject=?').get(digest('email:' + id))
                if (user) telegram.disconnect(user.id)
              }
            }
            db.exec('COMMIT')
          } catch (e) {
            db.exec('ROLLBACK')
            throw e
          }
        } else {
          const email = address(body.email)
          limit('login:' + email, 12)
          const row = sql('SELECT * FROM identities WHERE email=?').get(email)
          const result = await derive(password, row?.salt || random())
          check(
            row &&
              timingSafeEqual(result, row.secret) &&
              sql('SELECT id FROM identities WHERE id=? AND salt=?').get(row.id, row.salt),
            401,
            'Проверьте почту и пароль',
          )
          id = row.id
        }
        const session = random()
        sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(session), id, Date.now() + ttl * 1000)
        return set(session)
      } finally {
        pending--
      }
    },
  }
}
