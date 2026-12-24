import { Miniflare } from 'miniflare'
import { readFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'

// Only runs in the local test process. No test identities are included in the Worker.
export async function edge(origin = 'https://fixture.invalid') {
  const mf = new Miniflare({
    modules: true,
    script: await readFile('../commercial-candidate/server/index.js', 'utf8'),
    compatibilityDate: '2025-11-01',
    d1Databases: ['DB'],
    r2Buckets: ['BUCKET'],
    bindings: { OWNER_PIN: createHash('sha256').update('owner').digest('hex') },
  })
  try {
    const db = await mf.getD1Database('DB')
    const ddl = await readFile('drizzle/0000_market.sql', 'utf8')
    await db.batch(ddl.split('--> statement-breakpoint').map((s) => db.prepare(s.trim())))
    function dispatch(user, path, method, data, headers = {}) {
      const h = new Headers(headers)
      for (const name of [
        'oai-authenticated-user-id',
        'oai-authenticated-user-email',
        'content-length',
        'host',
        'connection',
        'accept-encoding',
      ])
        h.delete(name)
      if (user) {
        h.set('oai-authenticated-user-id', user)
        h.set('oai-authenticated-user-email', user + '@example.invalid')
      }
      return mf.dispatchFetch(origin + path, { method, headers: h, body: data })
    }
    const client =
      (user) =>
      async (path, data, nonce = randomUUID()) => {
        const r = await dispatch(user, '/api' + path, data ? 'POST' : 'GET', JSON.stringify(data), {
          'Content-Type': 'application/json',
          Origin: origin,
          'Idempotency-Key': nonce,
        })
        const result = await r.json()
        if (!r.ok)
          throw Object.assign(Error(path + ' ' + r.status + ' ' + result.error), { status: r.status })
        return result
      }
    return { dispatch, client, origin, close: () => mf.dispose() }
  } catch (e) {
    await mf.dispose()
    throw e
  }
}
