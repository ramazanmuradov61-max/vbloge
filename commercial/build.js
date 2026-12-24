import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { build } from 'esbuild'
// Validate the exact v4 presentation files even in a GitHub checkout or a source archive.
const expected = JSON.parse(await readFile('v4-assets.json', 'utf8'))
for (const [file, hash] of Object.entries(expected)) {
  const bytes = await readFile('../assets/' + file)
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Check v4 asset ' + file)
}
const config = await readFile('../.openai/hosting.json', 'utf8')
  .then(JSON.parse)
  .catch((err) => {
    if (err.code === 'ENOENT') return null
    throw err
  })
if (config) {
  if (config.project_id !== 'appgprj_6afc2c6bd40c8191bd8a9e7612c4590f') throw Error('Different Site')
  if ((config.d1 && config.d1 !== 'DB') || (config.r2 && config.r2 !== 'BUCKET'))
    throw Error('Review existing bindings')
  delete config.static
  Object.assign(config, { d1: 'DB', r2: 'BUCKET' })
}
const assets = {}
for (const [url, file, mime] of [
  ['/', 'web/index.html', 'text/html; charset=utf-8'],
  ['/commercial.css', 'web/commercial.css', 'text/css'],
  ['/client.js', 'web/client.js', 'text/javascript'],
  ['/assets/js/components/icons.js', '../assets/js/components/icons.js', 'text/javascript'],
  ['/domain.js', 'domain.js', 'text/javascript'],
  ...['design-system', 'screens', 'conversations'].map((name) => [
    '/assets/css/' + name + '.css',
    '../assets/css/' + name + '.css',
    'text/css',
  ]),
  ['/assets/fonts/Manrope.woff', '../assets/fonts/Manrope.woff', 'font/woff'],
  ['/assets/images/favicon.svg', '../assets/images/favicon.svg', 'image/svg+xml'],
])
  assets[url] = [mime, (await readFile(file)).toString('base64')]
const output = '../commercial-candidate'
for (const dir of ['server', '.openai', 'drizzle']) await mkdir(output + '/' + dir, { recursive: true })
const handler = `
import api from './worker.js'
const files=${JSON.stringify(assets)}
export default {
 async fetch(req,env){
  const path=new URL(req.url).pathname
  if(path.startsWith('/api/'))return api.fetch(req,env)
  if(!Object.hasOwn(files,path))return new Response('Страница не найдена',{status:404})
  const [type,encoded]=files[path]
  const headers={'Content-Type':type,'Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'self'; base-uri 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; form-action 'self'; frame-ancestors 'none'"}
  return new Response(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),{headers})
 }
}`
await build({
  stdin: { contents: handler, resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outfile: output + '/server/index.js',
})
if (config) await writeFile(output + '/.openai/hosting.json', JSON.stringify(config, null, 2))
await copyFile('drizzle/0000_market.sql', output + '/drizzle/0000_market.sql')
