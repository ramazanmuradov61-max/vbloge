// Feed a complete JSON map of table -> rows on stdin. Never write personal data to logs or disk.
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
const db = new DatabaseSync(':memory:')
const data = JSON.parse(readFileSync(0, 'utf8'))
for (const f of readdirSync('drizzle')
  .filter((f) => f.endsWith('.sql'))
  .sort())
  db.exec(readFileSync('drizzle/' + f, 'utf8'))
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
  .all()
  .map((t) => t.name)
function check(ok) {
  if (!ok) throw Error('Incomplete or inconsistent archive')
}
check(Object.keys(data).length === tables.length)
db.exec('PRAGMA foreign_keys=ON; BEGIN; PRAGMA defer_foreign_keys=ON')
let rows = 0
for (const table of tables) {
  const fields = db
    .prepare('PRAGMA table_info(' + table + ')')
    .all()
    .map((f) => f.name)
  const values = (r) => fields.map((k) => r[k])
  const stmt = db.prepare('INSERT INTO ' + table + ' VALUES(' + fields.map(() => '?').join(',') + ')')
  for (const row of data[table]) {
    check(fields.every((f) => Object.hasOwn(row, f)))
    stmt.run(...values(row))
    rows++
  }
  const canonical = (records) => JSON.stringify(records.map((r) => JSON.stringify(values(r))).sort())
  check(canonical(db.prepare('SELECT * FROM ' + table).all()) === canonical(data[table]))
}
db.exec('COMMIT')
check(db.prepare('PRAGMA foreign_key_check').all().length === 0)
check(db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok')
console.log({
  tables: tables.length,
  rows,
  foreignKeys: 'ok',
  integrity: 'ok',
  values: 'match',
  owner: !!db.prepare('SELECT 1 FROM platform_owner JOIN members ON members.id=member_id').get(),
})
db.close()
