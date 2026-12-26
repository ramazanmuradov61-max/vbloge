import { audienceBands, audienceSize } from "../services/marketRules.js";
import {recommendationService} from "../services/recommendationService.js";
import { bloggerCard } from "../components/product.js";
import { getState,isFavorite,toggleFavorite } from '../store.js';
import {escapeHtml as e,money} from '../components/ui.js';
import {icon} from '../components/icons.js';
import {profileAvatar} from '../components/premium.js';
import {placementPolicy} from '../services/placementPolicy.js';
import {reviewService} from '../services/reviewService.js';
const key='vbloge.catalog';
const defaults={query:'',city:'',niche:'',platform:'',format:'',budget:'',band:'',er:'',reach:'',verified:'',sort:'recommended'};
const read=()=>{try{return {...defaults,...JSON.parse(sessionStorage.getItem(key)||'{}')}}catch{return {...defaults}}};
const price=b=>Number(String(b.price).replace(/[^\d]/g,''))||0;
const name=b=>b.displayName||b.name;
const options=(values,current)=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'ru')).map(value=>`<option value="${e(value)}" ${value===current?'selected':''}>${e(value)}</option>`).join('');
const transition=id=>`creator-${String(id).replace(/[^a-z0-9-]/gi,'')}`;
export const bloggersView={
 title:'Подбор блогера',
 render(){
  const {bloggers}=getState(),f=read();
  const matches=new Map(recommendationService.bloggersForCampaign(sessionStorage.getItem("vbloge.activeCampaign"),bloggers.length).map(item=>[item.bloggerId,item.matchScore]));
  const select=(id,label,values)=>`<label class="catalog-filter"><span>${label}</span><select name="${id}" aria-label="${label}"><option value="">Все</option>${options(values,f[id])}</select></label>`;
  return `<section class="page creator-marketplace"><header class="catalog-heading"><div><h1>Подбор блогера</h1></div><a class="icon-button" href="#/favorites" aria-label="Избранное">${icon('favorite')}</a></header>
   <div class="catalog-controls"><label class="catalog-search">${icon('search')}<input name="query" type="search" value="${e(f.query)}" placeholder="Поиск авторов" aria-label="Поиск блогера" /></label><details class="catalog-filter-panel"><summary>${icon('filter',{size:18})}Фильтры <span data-filter-count></span></summary><div class="catalog-filter-fields">${select('city','Город',bloggers.map(b=>b.city))}${select('niche','Ниша',bloggers.map(b=>b.category))}${select('platform','Площадка',bloggers.flatMap(b=>placementPolicy.platforms(b)))}${select('format','Формат',bloggers.flatMap(b=>placementPolicy.formats(b)))}<label class="catalog-filter"><span>Бюджет до, ₽</span><input name="budget" type="number" min="0" value="${e(f.budget)}" placeholder="Без ограничения" /></label><label class="catalog-filter">Подписчики<select name="band"><option value="">Все</option>${audienceBands.map(([label],index)=>`<option value="${index}">${label}</option>`).join("")}</select></label>
   <label class="catalog-filter">ER от, %<input name="er" type="number" min="0" step="0.1"></label><label class="catalog-filter">Охват от<input name="reach" type="number" min="0"></label>
   <label class="catalog-filter">Верификация<select name="verified"><option value="">Любая</option><option value="yes">Подтвержденная</option></select></label>
   <button type="button" class="btn secondary" data-reset-filters>Сбросить</button></div></details></div>
   <div class="niche-rail" aria-label="Тематика">${["","Лайфстайл","Еда","Мода","Спорт","Красота","Технологии","Путешествия","Дом","Образование","Авто"].map(n=>`<button type="button" data-niche="${n}">${n || "Все"}</button>`).join("")}</div>
   <div class="catalog-applied" data-applied-filters></div><div class="catalog-result-line"><p><strong data-catalog-count>${bloggers.length}</strong> <span>демо-профилей</span></p><label><span class="sr-only">Сортировка</span><select name="sort" aria-label="Сортировка"><option value="recommended" ${f.sort==='recommended'?'selected':''}>Рекомендуемые</option><option value="price" ${f.sort==='price'?'selected':''}>Сначала дешевле</option><option value="rating" ${f.sort==='rating'?'selected':''}>По рейтингу</option></select></label></div>
   <div class="creator-grid">${bloggers.map((b,index)=>bloggerCard({blogger:b,index,favorite:isFavorite('bloggers',b.id),isBuyer:getState().currentRole!=='blogger',match:matches.get(b.id)??null})).join('')}</div>
   <section class="catalog-empty" data-catalog-empty hidden><h2>Пока нет совпадений</h2><p>Примененные фильтры показаны выше. Уберите один из них или начните заново.</p><button class="btn" type="button" data-reset-filters>Сбросить фильтры</button></section><p class="catalog-policy">${e(placementPolicy.note)}</p></section>`;
 },
 mount(){
  const f=read(),root=document.querySelector('.creator-marketplace'),grid=root.querySelector('.creator-grid'),bloggers=getState().bloggers;
  const cards=[...root.querySelectorAll('[data-creator-id]')];
  const labels={query:'Поиск',city:'Город',niche:'Ниша',platform:'Площадка',format:'Формат',budget:'До',band:'Подписчики',er:'ER от',reach:'Охват от',verified:'Верификация'};
  root.querySelectorAll("[name]").forEach(input=>input.value=f[input.name] || "");
  const apply=()=>{
   root.querySelectorAll("[data-niche]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.niche===f.niche)));
   const band=f.band!==""?audienceBands[Number(f.band)]:null;
   sessionStorage.setItem(key,JSON.stringify(f));let count=0;
   cards.forEach(card=>{const b=bloggers.find(b=>b.id===card.dataset.creatorId);const text=`${name(b)} ${b.name} ${b.city} ${b.category}`.toLowerCase();const visible=(!f.query||text.includes(f.query.toLowerCase()))&&(!f.city||b.city===f.city)&&(!f.niche||b.category===f.niche)&&(!f.platform||placementPolicy.platforms(b).includes(f.platform))&&(!f.format||placementPolicy.formats(b).includes(f.format))&&(!f.budget||price(b)<=Number(f.budget))&&(!band||audienceSize(b.audience)>=band[1]&&audienceSize(b.audience)<=band[2])&&(!f.er||parseFloat(String(b.engagement).replace(",", "."))>=Number(f.er))&&(!f.reach||audienceSize(b.avgReach)>=Number(f.reach))&&(!f.verified||b.verified===true);card.hidden=!visible;if(visible)count++;});
   const sorted=[...cards].sort((a,b)=>{const A=bloggers.find(x=>x.id===a.dataset.creatorId),B=bloggers.find(x=>x.id===b.dataset.creatorId);return f.sort==='price'?price(A)-price(B):f.sort==='rating'?reviewService.averageRating(B.id)-reviewService.averageRating(A.id):Number(b.dataset.match)-Number(a.dataset.match)});sorted.forEach(card=>grid.append(card));
   root.querySelector('[data-catalog-count]').textContent=count;root.querySelector('[data-catalog-empty]').hidden=count>0;
   const active=Object.keys(labels).filter(k=>f[k] && k!=='niche');root.querySelector('[data-filter-count]').textContent=active.length||'';root.querySelector('[data-applied-filters]').innerHTML=active.map(k=>`<button type="button" data-remove-filter="${k}" aria-label="Убрать фильтр ${labels[k]}">${labels[k]}: ${e(k==="band"?audienceBands[Number(f[k])]?.[0]:k==="verified"?"Подтвержденная":f[k])}${k==='budget'?' ₽':''} ${icon('close',{size:13})}</button>`).join('');
  };
  root.querySelectorAll("[data-niche]").forEach(button=>button.addEventListener("click",()=>{
    f.niche=button.dataset.niche;
    root.querySelector("[name=niche]").value=f.niche;
    apply();
  }));
  root.querySelectorAll('[name]').forEach(input=>input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{f[input.name]=input.value;apply();}));
  root.addEventListener('click',event=>{const reset=event.target.closest('[data-reset-filters]'),remove=event.target.closest('[data-remove-filter]');if(reset)Object.assign(f,defaults);if(remove)f[remove.dataset.removeFilter]='';if(reset||remove){root.querySelectorAll('[name]').forEach(input=>input.value=f[input.name]);apply();}});
  root.querySelectorAll('[data-save-creator]').forEach(button=>button.addEventListener('click',()=>{toggleFavorite('bloggers',button.dataset.saveCreator);const selected=isFavorite('bloggers',button.dataset.saveCreator);button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));}));
  root.querySelector('.catalog-filter-panel').addEventListener('keydown',event=>{if(event.key==='Escape'){event.currentTarget.open=false;event.currentTarget.querySelector('summary').focus();}});
  root.querySelectorAll('[data-invite-blogger]').forEach(link=>link.addEventListener('click',()=>{if(getState().currentRole!=='blogger')sessionStorage.setItem('vbloge.openInvite',link.dataset.inviteBlogger);}));
  apply();
 },
};
