import { readFile, mkdir, writeFile, cp } from 'node:fs/promises'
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
if (
  config &&
  (config.static ||
    config.project_id !== 'appgprj_6b2d386016a08191b50465731bb11d57' ||
    config.d1 !== 'DB' ||
    config.r2 !== 'BUCKET')
)
  throw Error('Use the separate closed pilot checkout. Never replace v4.')
const module = await build({
  entryPoints: ['web/table.js'],
  bundle: true,
  write: false,
  format: 'esm',
  minify: true,
})
const assets = {
  '/table.js': ['text/javascript', Buffer.from(module.outputFiles[0].contents).toString('base64')],
}
for (const [url, file, mime] of [
  ['/template.csv', 'web/template.csv', 'text/csv; charset=utf-8'],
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
await cp('drizzle', output + '/drizzle', { recursive: true })
