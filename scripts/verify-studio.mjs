import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const cache=new Map();
globalThis.localStorage={
  getItem:key=>cache.get(key) || null,
  setItem:(key,value)=>cache.set(key,String(value)),
  removeItem:key=>cache.delete(key),
};
globalThis.sessionStorage={...localStorage};

const store=await import("../assets/js/store.js");
const { demoService }=await import("../assets/js/services/demoService.js");
const { releaseService }=await import("../assets/js/services/releaseService.js");
const { seedMarketplace }=await import("../assets/js/services/marketDemo.js");
const { refreshStudio, sampleWorks }=await import("../assets/js/services/studioService.js");
const {seedConversations,conversationFiles,photoSource,reviseMessage}=await import("../assets/js/services/conversationService.js");
const { ledger, changeBalance }=await import("../assets/js/services/ledger.js");
const { analyticsService }=await import("../assets/js/services/analyticsService.js");
const { profileImage,campaignImage }=await import("../assets/js/components/premium.js");
const { campaignService }=await import("../assets/js/services/campaignService.js");
const { productText }=await import("../assets/js/components/ui.js");

demoService.resetInvestor({backup:false});
releaseService.migrate();
seedMarketplace();
store.setRole("buyer");
const customer=store.createCampaign({title:"Проверка маркировки",budget:84000});
refreshStudio();
const {bloggers,campaigns,deals}=store.getState();
assert.equal(store.getCampaign(customer.id).title,productText(customer.title));
assert.equal(new Set(bloggers.map(profileImage)).size,20);
function checkImage(src,widths) {
  assert.ok(existsSync(src),src);
  for (const width of widths) {
    const file=src.replace(".jpg",`-${width}.webp`);
    assert.ok(existsSync(file),file);
  }
}
for(const blogger of bloggers) {
  checkImage(profileImage(blogger),[128,256,512]);
  for (const work of sampleWorks(blogger)) checkImage(campaignImage({mediaKey:work.imageKey}),[320,640]);
}
for(const campaign of campaigns) checkImage(campaignImage(campaign),[320,640]);
assert.equal(new Set(campaigns.filter(c=>c.id!==customer.id).map(campaignImage)).size,campaigns.length-1);
const seeded=JSON.stringify(store.getState());
refreshStudio();
assert.equal(JSON.stringify(store.getState()),seeded);

const start=ledger().balance;
assert.throws(()=>changeBalance(0),/сумму/);
changeBalance(15000);
assert.equal(ledger().balance,start+15000);
const paid=deals.find(d=>d.stageIndex===6 && d.id.startsWith("public-demo-"));
assert.throws(()=>store.setRole("owner"),/роль/);
store.setRole("blogger",paid.bloggerId);
assert.throws(()=>campaignService.changeCover(customer.id,"x"),/владелец/);
const funds=ledger().balance;
assert.ok(funds>0);
assert.throws(()=>changeBalance(funds+1),/превышает/);
changeBalance(funds);
assert.equal(ledger().balance,0);
store.toggleFavorite("campaigns",customer.id);
assert.ok(analyticsService.getDashboard().reports.every(r=>r.deal.bloggerId===paid.bloggerId));
seedConversations();
const beforeSeed=JSON.stringify(store.getState().messages);
seedConversations();
assert.equal(JSON.stringify(store.getState().messages),beforeSeed);
assert.throws(()=>reviseMessage("chat-nike-mila","m3","Новый текст"),/нельзя/);
const photos=store.getState().chatThreads.flatMap(t=>conversationFiles(t)).filter(f=>photoSource(f));
assert.ok(photos.length>=20);
for (const photo of photos) {
  for (const width of [320,640,960]) assert.ok(existsSync(photoSource(photo,width)));
}
const message={id:"test-reply",text:"Уточним время публикации?"};
store.addMessage(paid.chatId,message);
store.addMessage(paid.chatId,message);
assert.equal(store.getMessages(paid.chatId).filter(m=>m.id===message.id).length,1);
store.setRole("blogger","tech-den");
assert.throws(()=>store.addMessage(paid.chatId,{id:"new",text:"test"}),/другому/);
assert.equal(store.isFavorite("campaigns",customer.id),false);
store.setRole("buyer");
assert.equal(ledger().balance,start+15000);
assert.equal(store.unreadCount(paid.chatId),1);
store.readConversation(paid.chatId);
assert.equal(store.unreadCount(paid.chatId),0);
store.setRole("blogger",paid.bloggerId);
assert.ok(store.isFavorite("campaigns",customer.id));
assert.equal(ledger().balance,0);
const reloaded=await import("../assets/js/store.js?reload-studio");
assert.equal(reloaded.actorKey(),paid.bloggerId);
assert.equal(reloaded.getMessages(paid.chatId).at(-1).text,message.text);
const before=store.getState();
const save=localStorage.setItem;
localStorage.setItem=()=>{throw new Error("quota");};
assert.throws(()=>store.setState({bloggers:[]}),/quota/);
assert.equal(store.getState(),before);
localStorage.setItem=save;
console.log("PASS studio assets, migration, identities, wallet, chat, permissions, favorites, stats, reload and quota rollback.");
