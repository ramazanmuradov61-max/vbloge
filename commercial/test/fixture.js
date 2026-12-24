import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../worker.js'
import { randomUUID, createHash } from 'node:crypto'

export function fixture() {
  const sql = new DatabaseSync(':memory:')
  sql.exec('PRAGMA foreign_keys=ON')
  sql.exec(readFileSync('drizzle/0000_market.sql', 'utf8'))
  function prepared(query, params = []) {
    const st = sql.prepare(query)
    return {
      bind: (...values) => prepared(query, values),
      async first() {
        return st.get(...params) || null
      },
      async all() {
        return { results: st.all(...params) }
      },
      run() {
        return st.run(...params)
      },
    }
  }
  const DB = {
    prepare: prepared,
    async batch(statements) {
      sql.exec('BEGIN IMMEDIATE')
      try {
        const rows = statements.map((s) => s.run())
        sql.exec('COMMIT')
        return rows
      } catch (e) {
        sql.exec('ROLLBACK')
        throw e
      }
    },
  }
  const store = new Map()
  const env = {
    DB,
    OWNER_PIN: createHash('sha256').update('owner').digest('hex'),
    BUCKET: {
      async get(k) {
        return { body: store.get(k) }
      },
      async put(k, data) {
        store.set(k, data)
      },
      async delete(k) {
        store.delete(k)
      },
    },
  }
  const origin = 'https://fixture.invalid'
  function dispatch(user, path, method, data, headers = {}) {
    const trusted = new Headers(headers)
    if (user) {
      trusted.set('oai-authenticated-user-id', user)
      trusted.set('oai-authenticated-user-email', user + '@example.invalid')
    }
    trusted.set('CF-Connecting-IP', user || 'guest')
    return worker.fetch(new Request(origin + '/api' + path, { method, headers: trusted, body: data }), env)
  }
  const client =
    (user) =>
    async (path, data, nonce = randomUUID()) => {
      const r = await dispatch(user, path, data ? 'POST' : 'GET', JSON.stringify(data), {
        'Content-Type': 'application/json',
        Origin: origin,
        'Idempotency-Key': nonce,
      })
      const v = await r.json()
      if (!r.ok) throw Object.assign(Error(path + ' ' + r.status + ' ' + v.error), { status: r.status })
      return v
    }
  return { sql, env, client, dispatch, origin }
}
export const authorData = (handle = 'aida') => ({
  name: 'Аида',
  handle,
  email: handle + '@example.invalid',
  region: 'Дагестан',
  city: 'Дербент',
  category: 'Кафе',
  notes: 'Только владелец',
  contacts: 'Не раскрывать',
  accounts: [
    {
      platform: 'vk',
      handle,
      followers: 12000,
      reach: 4300,
      views: 5300,
      likes: 300,
      comments: 40,
      er: 2.8,
      age: '18–30',
      geography: 'Дербент',
      gender: '70% Ж',
      source: 'Снимок',
      measured_on: '2026-01-01',
    },
  ],
  prices: [{ platform: 'vk', price: 1800000, format: 'Клип' }],
  dates: ['2099-01-02'],
})
export const campaign = {
  title: 'Открытие кафе',
  kind: 'open',
  budget: 20000000,
  slots: 10,
  cap: 2000000,
  region: 'Дагестан',
  category: 'Кафе',
  platform: 'vk',
  format: 'Клип',
  min_followers: 10000,
  max_followers: 100000,
  deadline: '2099-05-01',
  terms: 'Показать три блюда и адрес',
}
