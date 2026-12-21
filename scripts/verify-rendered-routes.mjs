import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
const cache=new Map();
globalThis.localStorage={getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,String(v)),removeItem:k=>cache.delete(k)};
globalThis.sessionStorage={...localStorage};
const root=new URL('../assets/js/',import.meta.url);
const store=await import(new URL('store.js',root));
const {demoService}=await import(new URL('services/demoService.js',root));
demoService.resetInvestor({backup:false});
let count=0;
for(const role of ['buyer','blogger']) {
 store.setRole(role);
 for(const [file,name,params] of [['home','homeView',{}],['campaigns','campaignsView',{}],['bloggers','bloggersView',{}],['campaign-detail','campaignDetailView',{id:'nike-air-max'}],['blogger-detail','bloggerDetailView',{id:'mila-fresh'}],['deal-detail','dealDetailView',{id:'deal-nike-mila'}],['deals','dealsView',{}],['profile','profileView',{}],['chat','chatView',{}],['ai','aiView',{}],['wallet','walletView',{}],['settings','settingsView',{}],['calendar','calendarView',{}],['notifications','notificationsView',{}]]) {
  const view=(await import(new URL(`views/${file}.js`,root)))[name];
  const html=view.render({params,path:`/${file}`});assert(html.includes('<'),`${role}/${file} empty`);
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,`${role}/${file} duplicate IDs`);
  for(const [,src] of html.matchAll(/\ssrc="(\.\/assets\/[^"]+)"/g)) assert(existsSync(new URL(src,new URL('../',import.meta.url))),`Missing ${src}`);
  for(const [,srcset] of html.matchAll(/\ssrcset="([^"]+)"/g)) for(const source of srcset.split(',')) assert(existsSync(new URL(source.trim().split(' ')[0],new URL('../',import.meta.url))),`Missing ${source}`);
  count++;
 }
}
console.log(`PASS: ${count} route/role renders, image sources and unique element IDs. Browser layout is not covered.`);
