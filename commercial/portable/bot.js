import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { telegramNotice } from '../telegram.js'
const digest = (value) => createHash('sha256').update(value).digest()
// Disabled until the operator configures a webhook, secret and explicit opt-in.
export function bot(db, { name, token, secret, enabled = false }, transport = fetch) {
  if (!enabled) return null
  if (!/^\w+bot$/i.test(name) || !token || !secret || secret.length < 32) throw Error('Missing bot settings')
  db.exec(`CREATE TABLE IF NOT EXISTS bot_codes(code BLOB PRIMARY KEY,user_id TEXT UNIQUE REFERENCES members(id),expires INTEGER);
 CREATE TABLE IF NOT EXISTS bot_links(user_id TEXT PRIMARY KEY REFERENCES members(id),chat TEXT UNIQUE,linked_at TEXT);
 CREATE TABLE IF NOT EXISTS bot_otp(user_id TEXT PRIMARY KEY REFERENCES bot_links(user_id) ON DELETE CASCADE,code BLOB,expires INTEGER);
 CREATE TABLE IF NOT EXISTS bot_sent(alert_id INTEGER PRIMARY KEY REFERENCES alerts(id));`)
  const q = (s) => db.prepare(s)
  return {
    link(user) {
      const code = randomBytes(24).toString('hex')
      q('INSERT OR REPLACE INTO bot_codes VALUES(?,?,?)').run(digest(code), user, Date.now() + 600000)
      return 'https://t.me/' + name + '?start=' + code
    },
    disconnect(user) {
      q('DELETE FROM bot_codes WHERE user_id=?').run(user)
      q('DELETE FROM bot_links WHERE user_id=?').run(user)
    },
    consume(subject, code) {
      return (
        q(
          'DELETE FROM bot_otp WHERE user_id IN (SELECT id FROM members WHERE subject=? AND id NOT IN (SELECT member_id FROM platform_owner) AND id NOT IN (SELECT member_id FROM suspensions)) AND code=? AND expires>?',
        ).run(subject, digest(code), Date.now()).changes === 1
      )
    },
    webhook(header, update) {
      if (!header || !timingSafeEqual(digest(header), digest(secret))) return false
      const m = update.message
      if (m?.chat?.type !== 'private' || !m.from?.id || m.from.id !== m.chat.id) return false
      const chat = String(m.chat.id)
      if (m.text === '/stop') return q('DELETE FROM bot_links WHERE chat=?').run(chat).changes > 0
      if (m.text === '/login') {
        const row = q(
          'SELECT user_id FROM bot_links WHERE chat=? AND user_id NOT IN (SELECT member_id FROM platform_owner) AND user_id NOT IN (SELECT member_id FROM suspensions)',
        ).get(chat)
        if (!row) return false
        const code = randomBytes(8).toString('hex')
        q('INSERT OR REPLACE INTO bot_otp VALUES(?,?,?)').run(row.user_id, digest(code), Date.now() + 180000)
        return transport('https://api.telegram.org/bot' + token + '/sendMessage', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            chat_id: chat,
            text: 'Код входа в vbloge на 3 минуты. Никому его не сообщайте.\n' + code,
          }),
          signal: AbortSignal.timeout(6000),
        }).then((r) => r.ok)
      }
      const code = m.text?.match(/^\/start ([0-9a-f]{48})$/)?.[1]
      if (!code) return false
      const row = q('DELETE FROM bot_codes WHERE code=? AND expires>? RETURNING user_id').get(
        digest(code),
        Date.now(),
      )
      if (!row) return false
      return (
        q('INSERT OR IGNORE INTO bot_links VALUES(?,?,?)').run(row.user_id, chat, new Date().toISOString())
          .changes === 1
      )
    },
    async flush() {
      const items = q(
        `SELECT a.*,b.chat FROM alerts a JOIN bot_links b ON a.user_id=b.user_id WHERE a.created_at>b.linked_at AND a.read_at IS NULL AND NOT EXISTS(SELECT 1 FROM bot_sent WHERE alert_id=a.id) AND NOT EXISTS(SELECT 1 FROM suspensions WHERE member_id=a.user_id) ORDER BY a.id LIMIT 20`,
      ).all()
      for (const a of items) {
        const payload = telegramNotice(a, a.user_id)
        if (!q('INSERT OR IGNORE INTO bot_sent VALUES(?)').run(a.id).changes || !payload) continue
        try {
          const r = await transport('https://api.telegram.org/bot' + token + '/sendMessage', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ chat_id: a.chat, text: payload.text }),
            signal: AbortSignal.timeout(6000),
          })
          if (!r.ok || !(await r.json()).ok) throw Error()
        } catch {
          q('DELETE FROM bot_sent WHERE alert_id=?').run(a.id)
          throw Error('Не удалось отправить уведомление')
        }
      }
    },
  }
}
