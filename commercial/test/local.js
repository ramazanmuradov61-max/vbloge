import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { edge } from './edge.js'
import { pathToFileURL } from 'node:url'

// Disposable, loopback-only simulation of the Sites authentication boundary.
// No route in the packaged Worker accepts test tokens.
export async function local() {
  const tokens = new Map()
  function link(user) {
    const code = '/' + randomUUID()
    tokens.set(code, user)
    return origin + code
  }
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const host = '127.0.0.1:' + server.address().port
  const origin = 'http://' + host
  let x
  try {
    x = await edge(origin)
  } catch (e) {
    server.close()
    throw e
  }
  server.on('request', async (req, res) => {
    try {
      if (req.headers.host !== host || !req.url.startsWith('/') || req.url.startsWith('//'))
        return res.writeHead(403).end()
      if (req.url === '/favicon.ico') return res.writeHead(204).end()
      const ticket = tokens.get(req.url)
      if (ticket) {
        tokens.delete(req.url)
        const sid = randomUUID()
        tokens.set(sid, ticket)
        return res
          .writeHead(303, {
            'set-cookie': 'vb_test=' + sid + '; HttpOnly; SameSite=Strict; Path=/',
            location: '/',
            'cache-control': 'no-store',
            'referrer-policy': 'no-referrer',
          })
          .end()
      }
      const sid = req.headers.cookie?.match(/(?:^|; *)vb_test=([\da-f-]+)/)?.[1]
      const who = tokens.get(sid)
      if (who && req.url === '/signout-with-chatgpt') {
        tokens.delete(sid)
        if (import.meta.url === pathToFileURL(process.argv[1]).href)
          console.log('Повторный вход', who + '@example.invalid', link(who))
        return res
          .writeHead(200, {
            'set-cookie': 'vb_test=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0',
            'content-type': 'text/plain; charset=utf-8',
            'cache-control': 'no-store',
          })
          .end('Вы вышли из тестового кабинета. Для повторного входа откройте новую ссылку из терминала.')
      }
      if (!who) return res.writeHead(401).end('Open a test session link in a separate browser profile')
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        if ((size += chunk.length) > 5 * 1024 * 1024) return res.writeHead(413).end()
        chunks.push(chunk)
      }
      const headers = {}
      for (const name of ['origin', 'content-type', 'idempotency-key'])
        if (req.headers[name]) headers[name] = req.headers[name]
      const result = await x.dispatch(
        who,
        req.url,
        req.method,
        size ? Buffer.concat(chunks) : undefined,
        headers,
      )
      const output = Object.fromEntries(result.headers)
      delete output['content-encoding']
      delete output['content-length']
      res.writeHead(result.status, output).end(Buffer.from(await result.arrayBuffer()))
    } catch {
      res.writeHead(500).end()
    }
  })
  return {
    origin,
    link,
    async close() {
      server.close()
      server.closeAllConnections()
      await x.close()
    },
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const x = await local()
  console.log(
    'Локальные тестовые сессии. Откройте каждую ссылку в отдельном профиле браузера. Только вымышленные данные.',
  )
  for (const user of ['owner', 'buyer', 'aida']) console.log(user + '@example.invalid', x.link(user))
  process.once('SIGINT', () => x.close())
}
