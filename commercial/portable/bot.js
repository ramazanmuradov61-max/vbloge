import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { telegramNotice } from '../telegram.js'
const digest = (value) => createHash('sha256').update(value).digest()
// Disabled until the operator configures a webhook, secret and explicit opt-in.
export function bot(db, { name, token, secret, enabled = false }, transport = fetch) {
  if (!enabled) return null
  if (!/^\w+bot$/i.test(name) || !token || !secret || secret.length < 32) throw Error('Missing bot settings')
  db.exec(`CREATE TABLE IF NOT EXISTS bot_codes(code BLOB PRIMARY KEY,user_id TEXT UNIQUE REFERENCES members(id),expires INTEGER);
 CREATE TABLE IF NOT EXISTS bot_links(user_id TEXT PRIMARY KEY REFERENCES members(id),chat TEXT UNIQUE,linked_at TEXT);
 CREATE TABLE IF NOT EXISTS bot_sent(alert_id INTEGER PRIMARY KEY REFERENCES alerts(id));`)
  const q = (s) => db.prepare(s)
  return {
    link(user) {
      const code = randomBytes(24).toString('hex')
      q('INSERT OR REPLACE INTO bot_codes VALUES(?,?,?)').run(digest(code), user, Date.now() + 600000)
      return 'https://t.me/' + name + '?start=' + code
    },
    webhook(header, update) {
      if (!header || !timingSafeEqual(digest(header), digest(secret))) return false
      const m = update.message
      if (m?.chat?.type !== 'private' || !m.from?.id || m.from.id !== m.chat.id) return false
      const chat = String(m.chat.id)
      if (m.text === '/stop') return q('DELETE FROM bot_links WHERE chat=?').run(chat).changes > 0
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
