// Bundle the existing v4 application for an offline presentation, with no server API.
import { build } from 'esbuild'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const root = '../assets/'
const encoded = (path) => readFileSync(root + path).toString('base64')
const media = {}
for (const [folder, width] of [
  ['profiles', 512],
  ['campaigns', 640],
]) {
  for (const f of readdirSync(root + 'images/' + folder)) {
    if (f.endsWith('-' + width + '.webp'))
      media[folder + '/' + f.slice(0, -9)] = encoded('images/' + folder + '/' + f)
  }
}
const css = ['design-system', 'screens', 'conversations']
  .map((name) => readFileSync(root + 'css/' + name + '.css', 'utf8'))
  .join('\n')
  .replace('../fonts/Manrope.woff', 'data:font/woff;base64,' + encoded('fonts/Manrope.woff'))
const result = await build({
  entryPoints: [root + 'js/app.js'],
  bundle: true,
  format: 'esm',
  write: false,
  minify: true,
})
const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>vbloge · Демо</title>
<style>${css}</style><body><div id="app"></div>
<script>
window.vblogeFirstVisit=!localStorage.getItem('vbloge.store')&&!localStorage.getItem('vblogge.store')
if(!location.hash)location.hash='/home'
const bank=${JSON.stringify(media)}
const urls={}
function adapt(node){
 if(!node.querySelectorAll)return
 for(const el of [node,...node.querySelectorAll('img,source')]){
 if(el.tagName==='SOURCE'){el.removeAttribute('srcset');continue}
 if(el.tagName!=='IMG')continue
 const m=(el.getAttribute('src')||'').match(/images\\/((?:campaigns|profiles)\\/[a-z0-9-]+?)(?:-\\d{3})?\\.(?:jpg|webp)$/)
 if(!m||!bank[m[1]])continue
 el.src=urls[m[1]] ||= URL.createObjectURL(new Blob([Uint8Array.from(atob(bank[m[1]]),c=>c.charCodeAt(0))],{type:'image/webp'}))
 }
}
new MutationObserver(entries=>entries.forEach(e=>e.addedNodes.forEach(adapt))).observe(document.body,{subtree:true,childList:true})
</script>
<script type="module">${result.outputFiles[0].text}</script></body></html>`
writeFileSync(process.argv[2] || '../commercial-candidate/demo.html', html)
