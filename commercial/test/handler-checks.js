import { market } from '../market.js'
import { storage } from '../storage.js'
import { people } from '../people.js'
import { crm } from '../crm.js'
export async function checks() {
  const at = '2026-01-01T10:00:00Z',
    profile = {
      id: 'p',
      user_id: 'a',
      curator_id: 'o',
      email_hash: 'private',
      handle: 'aida',
      name: 'Аида',
      state: 'published',
      version: 3,
      prices: '[{"platform":"vk","format":"Клип","price":1800000}]',
      dates: '[]',
      notes: 'private',
      data: '{"portfolio":[],"accounts":[{"platform":"vk"}]}',
    }
  const o = {
    id: 'chat',
    buyer_id: 'b',
    author_id: 'a',
    proposer: 'b',
    profile_id: 'p',
    campaign_id: 'cmp',
    price: 1800000,
    platform: 'vk',
    format: 'Клип',
    version: 1,
    state: 'pending',
    terms: 'Условия',
    deadline: '2099-01-01',
  }
  let writes = [],
    n = 0
  function verify(ok, msg) {
    if (!ok) throw Error(msg)
    n++
  }
  // Checks generated commands and parameter arity. Does not execute SQL.
  const DB = {
    prepare(sql) {
      return {
        bind(...args) {
          if (args.includes(undefined) || (sql.match(/\?/g) || []).length !== args.length) throw Error(sql)
          return {
            sql,
            args,
            first: async () => {
              if (sql.includes('FROM offers o')) return ['a', 'b'].includes(args.at(-1)) ? o : null
              if (sql.includes('FROM profiles')) return profile
              if (sql.includes('FROM invites') || sql.includes('JOIN invites')) return null
              return null
            },
            all: async () => ({ results: [] }),
          }
        },
      }
    },
    batch: async (rows) => {
      writes = rows
    },
  }
  const make = (user_id, op, b = {}, key = 'chat') => {
    const db = storage({ DB })
    return {
      path: 'offers',
      op,
      b,
      key,
      db,
      u: { id: user_id, owner: user_id === 'o', buyer: user_id === 'b', email: 'test@example.invalid' },
      write: true,
      at,
      platforms: ['vk'],
      notify: (target, event, subject) =>
        db.put('alerts', { user_id: target, event, subject, created_at: at }),
      audit: (action, subject) => db.put('journal', { actor: user_id, action, subject, at }),
      owner: async () => 'o',
    }
  }
  async function run(ctx, handler = market) {
    writes = []
    const result = await handler(ctx)
    await ctx.db.commit()
    return result
  }
  async function reject(ctx, handler = market) {
    let denied = false
    try {
      await run(ctx, handler)
    } catch (e) {
      if (!e.status) throw e
      denied = true
    }
    verify(denied && !writes.length, 'unauthorized write')
  }
  await run(make('a', 'accept', { version: 1 }))
  for (const token of [
    'INSERT INTO deals',
    'INSERT INTO deal_history',
    'INSERT INTO journal',
    'INSERT INTO alerts',
    'UPDATE offers',
    'sum(amount)',
    'count(*)',
    "state='published'",
  ])
    verify(
      writes.some((q) => q.sql.includes(token)),
      token,
    )
  await reject(make('b', 'accept', { version: 1 }))
  await reject(make('a', 'accept', { version: 2 }))
  await reject(make('o', 'send', { body: 'x' }))
  await run(make('a', 'send', { body: 'Привет' }))
  verify(writes.find((s) => s.sql.startsWith('INSERT INTO messages')).args.includes('a'), 'sender')
  verify(writes.find((s) => s.sql.startsWith('INSERT INTO alerts')).args.includes('b'), 'recipient')
  await run(make('b', 'counter', { price: 1700000, message: 'Цена', version: 1 }))
  verify(
    writes.some((s) => s.sql.startsWith('UPDATE offers SET price')),
    'new terms',
  )
  await run({ ...make('b', '', { index: 0, version: 3 }, 'p'), path: 'basket' })
  verify(
    writes.some((s) => s.sql.includes('INSERT INTO baskets')),
    'basket',
  )
  await reject({ ...make('a', '', { index: 0, version: 3 }, 'p'), path: 'basket' })
  await reject({ ...make('b', '', { index: 0, version: 2 }, 'p'), path: 'basket' })
  await reject(
    { ...make('b', 'change', { version: 3, action: 'publish', authorized: true }, 'p'), path: 'people' },
    people,
  )
  await reject(
    { ...make('o', 'change', { version: 3, action: 'pricing', value: [] }, 'p'), path: 'people' },
    people,
  )
  await run(
    {
      ...make(
        'a',
        'change',
        { version: 3, action: 'pricing', value: [{ platform: 'vk', format: 'Клип', price: 1900000 }] },
        'p',
      ),
      path: 'people',
    },
    people,
  )
  verify(
    writes.some((s) => s.sql.startsWith('UPDATE profiles SET prices')),
    'price update',
  )
  await run(
    {
      ...make(
        'b',
        '',
        {
          company: 'Кафе',
          contact: 'demo@example.invalid',
          kind: 'managed',
          name: 'Имя',
          city: 'Дербент',
          budget: 500000,
          product: 'Меню',
        },
        '',
      ),
      path: 'leads',
    },
    crm,
  )
  verify(
    writes.some((s) => s.sql.startsWith('INSERT INTO leads')),
    'crm lead',
  )
  await reject({ ...make('a', ''), path: 'crm', write: false }, crm)
  return n
}
