import { uid, check } from './domain.js'
export function storage(env) {
  const db = env.DB
  const stmt = (sql, args) => (args.length ? db.prepare(sql).bind(...args) : db.prepare(sql))
  const one = (sql, ...args) => stmt(sql, args).first()
  const all = async (sql, ...args) => (await stmt(sql, args).all()).results
  const writes = []
  const run = (sql, ...args) => {
    writes.push(stmt(sql, args))
  }
  const put = (table, row) => {
    const keys = Object.keys(row)
    run(
      'INSERT INTO ' + table + ' (' + keys.join(',') + ') VALUES (' + keys.map(() => '?').join(',') + ')',
      ...Object.values(row),
    )
  }
  // A failed CHECK aborts the complete D1 batch, including any earlier writes.
  const guard = (where, ...args) => {
    const id = uid()
    run('INSERT INTO guards(id,ok) SELECT ?,CASE WHEN (' + where + ') THEN 1 ELSE 0 END', id, ...args)
    run('DELETE FROM guards WHERE id=?', id)
  }
  const commit = async () => {
    check(writes.length <= 95, 422, 'Разделите операцию на несколько частей')
    if (writes.length) await db.batch(writes)
  }
  return { one, all, run, put, guard, commit }
}
export function bucket(env) {
  return {
    async write(key, bytes, type) {
      await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } })
    },
    async read(key) {
      return env.BUCKET.get(key)
    },
    async remove(key) {
      await env.BUCKET.delete(key)
    },
  }
}
export async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
}
