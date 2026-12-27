import { demoCreatorId, getBlogger, getState, unreadCount as countUnread } from "../store.js";

import {placementPolicy} from "../services/placementPolicy.js";
import {reviewService} from "../services/reviewService.js";
import {escapeHtml as e,money,statusBadge,button,initials} from './ui.js';
import {icon} from './icons.js';
import {campaignThumbnail,profileAvatar} from './premium.js';
export const formatDate=value=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return value||'Без срока';return new Date(`${value}T12:00:00`).toLocaleDateString('ru-RU',{day:'numeric',month:'short'});};
export const roleSwitcher=role=>`<div class="role-switcher" role="group" style="--role-index:${role==='blogger'?1:0}" aria-label="Переключатель роли"><button class="${role!=='blogger'?'active':''}" type="button" data-role-switch="buyer" aria-pressed="${role!=='blogger'}">Закупщик</button><button class="${role==='blogger'?'active':''}" type="button" data-role-switch="blogger" aria-pressed="${role==='blogger'}">Блогер</button></div>`;
export const quickAction=({href,title,iconName,tone=''})=>`<a class="mobile-action ${e(tone)}" href="${e(href)}"><span aria-hidden="true">${icon(iconName,{size:21})}</span><strong>${e(title)}</strong></a>`;
export const appHeader=({user,role,unreadCount,basePath,detail,label,returnTo})=>`<header class="topbar"><div class="mobile-context-bar">${detail?`<a class="icon-button" href="#${e(returnTo || "/"+basePath)}" ${returnTo?'data-back-to-chat aria-label="Вернуться в переписку"':'aria-label="Назад"'}>${icon('back',{size:21})}</a>`:`<a class="mobile-brand" href="#/home"><span class="brand-mark">${icon("logo",{size:24})}</span><strong>vbloge</strong></a>`}<span class="mobile-context-title ${detail?"is-detail":""}">${e(label)}</span></div><div class="topbar-actions">${getState().demoMode?`<button type="button" class="demo-trigger" data-switch-demo aria-label="Демо · сменить участника">${icon("swap",{size:15})}Демо</button>`:""}<a class="icon-button notification-button" href="#/notifications" aria-label="Уведомления">${icon('notifications')}${unreadCount?`<span class="notification-dot">${unreadCount>9?"9+":unreadCount}</span>`:''}</a><a class="user-chip" href="#/profile" aria-label="Мой профиль">${profileAvatar({person:role==="blogger"?getBlogger(demoCreatorId):{id:"anna-morozova",name:user.name},name:user.name,size:'sm',online:true,loading:'eager'})}<span><strong>${e(user.name)}</strong><span class="meta">${e(user.role)}</span></span></a></div></header>`;
export const campaignCard=({campaign:c,status,nextStep,progress,favorite,responses})=>`<article class="premium-campaign-card" data-campaign-card data-responses="${!!responses}" data-campaign-search="${e(`${c.title} ${c.brand} ${c.category} ${status}`.toLowerCase())}" data-campaign-status="${e(status.toLowerCase())}" data-campaign-deadline="${!!c.deadline}"><a href="#/campaigns/${e(c.id)}" class="premium-campaign-link" aria-label="Открыть кампанию ${e(c.title)}">${campaignThumbnail({campaign:c,className:'premium-campaign-media'})}<span class="premium-campaign-copy"><span class="premium-campaign-heading"><span><small>${e(c.brand)} · ${e(c.category||'Кампания')}</small><strong>${e(c.title)}</strong></span>${statusBadge(status)}</span><span class="premium-campaign-facts"><span><small>Бюджет</small><strong>${money(c.budget)}</strong></span><span><small>Дедлайн</small><strong>${e(formatDate(c.deadline))}</strong></span></span><span class="premium-campaign-next"><span><small>Следующий шаг</small><strong>${e(nextStep)}</strong></span>${icon('chevron',{size:17})}</span><span class="premium-progress-row"><i><b style="width:${Number(progress)||0}%"></b></i><strong>${Number(progress)||0}%</strong></span></span></a><button type="button" class="icon-button premium-favorite ${favorite?'selected':''}" data-fav-campaign="${e(c.id)}" aria-label="${favorite?'Убрать из избранного':'Добавить в избранное'}">${icon('favorite',{size:18})}</button></article>`;
export function dealCard(deal) {
  const {campaign:c,blogger:b} = deal;
  const buyer = getState().currentRole !== "blogger";
  const count = countUnread(deal.chatId);
  const revise = /правк/i.test(deal.status);
  const actions = buyer
    ? ["Проверить приглашение","Подтвердить оплату","Ждём креатив","Автор готовит публикацию",revise?"Ждём исправления":"Проверить отчёт","Подтвердить выплату"]
    : ["Открыть приглашение","Ждём оплату","Добавить креатив","Отправить результат",revise?"Внести правки":"Отчёт на проверке","Ждём выплату"];
  const next = actions[deal.stageIndex] || "Отзывы и история";
  const theirTurn = buyer ? [0,2,3].includes(deal.stageIndex) || revise : [1,5].includes(deal.stageIndex) || (deal.stageIndex===4 && !revise);
  return `<article class="deal-list-card" data-deal-row data-deal-state="${deal.stageIndex>=6?"done":theirTurn?"waiting":"action"}" data-deal-search="${e([c.title,c.brand,b.displayName,b.name].join(" ").toLowerCase())}">
    <a class="deal-list-main" href="#/deals/${e(deal.id)}">
      ${campaignThumbnail({campaign:c,className:"deal-list-thumbnail"})}
      <span class="deal-list-copy"><strong>${e(c.title)}</strong>
        <small class="deal-list-person">${profileAvatar({person:buyer?b:{id:"anna-morozova"},size:"xs"})}${e(buyer?b.displayName||b.name:c.brand)}</small>
        <span class="deal-list-mobile-facts"><b>${money(deal.amount)}</b><small>${e(formatDate(deal.due))}</small></span>
      </span>
      <span class="list-card-tail">${statusBadge(deal.status)}${icon("chevron",{size:17})}</span>
    </a>
    <div class="deal-list-meta">
      <a class="deal-next" href="#/deals/${e(deal.id)}">${icon("arrow",{size:16})}<strong>${e(next)}</strong></a>
      <a class="icon-button notification-button" href="#/chat/${e(deal.chatId)}" aria-label="Открыть чат">${icon("chat",{size:20})}${count?`<span class="notification-dot">${count}</span>`:""}</a>
    </div>
  </article>`;
}
export const profileHeader=({person,name,subtitle,metrics=[],rating='',companyIdentity=false})=>`<section class="profile-identity"><div class="profile-identity-head">${companyIdentity?`<span class="avatar company-logo" aria-label="Логотип компании">${e(initials(name))}</span>`:profileAvatar({person,name,size:'xl',verified:person?.verified===true,loading:'eager'})}<span><h1>${e(name)}</h1><small>${e(subtitle)}</small></span>${rating?statusBadge(rating):''}</div><div class="profile-key-metrics" style="--metric-columns:${metrics.length}">${metrics.map(m=>`<div><span>${e(m.label)}</span><strong class="${String(m.value).includes("₽")?"metric-amount":""}">${e(m.value)}</strong></div>`).join('')}</div></section>`;
export {button as premiumButton};

const price=b=>Number(String(b.price).replace(/[^\d]/g,''))||0;
const name=b=>b.displayName||b.name;
const transition=id=>`creator-${String(id).replace(/[^a-z0-9-]/gi,'')}`;
export function bloggerCard({blogger:b,index=0,favorite=false,isBuyer=true,match=null}) {
  const platforms = placementPolicy.platforms(b);
  const rating = reviewService.averageRating(b.id);
  const href = `#/bloggers/${e(b.id)}`;
  return `<article class="creator-card" data-creator-id="${e(b.id)}" data-match="${Number(match)||0}">
    <div class="creator-photo">
      <a class="creator-portrait" style="view-transition-name:${transition(b.id)}" href="${href}" aria-label="Профиль ${e(name(b))}">
        ${profileAvatar({person:b,name:name(b),size:"xl",loading:index<4?"eager":"lazy"})}
        <span class="portrait-stat">${icon("users",{size:14})}${e(b.audience)}${rating?` · ★ ${rating.toFixed(1)}`:""}</span>
      </a>
      <button class="icon-button creator-save ${favorite?"selected":""}" type="button" data-save-creator="${e(b.id)}" aria-label="Сохранить ${e(name(b))}" aria-pressed="${favorite}">${icon("favorite",{size:19})}</button>
    </div>
    <a class="creator-card-copy" href="${href}">
      <h2>${e(name(b))}${b.verified?icon("verified",{size:16}):""}</h2>
      <p>${e(b.category)} · ${e(b.city)}</p>
      <small>${e(platforms.slice(0,2).join(" · "))}</small>
      <div class="creator-detail-data"><span>ER ${e(b.engagement)}</span>${match?`<span class="creator-match">${icon("ai",{size:14})} ${match}%</span>`:`<span>${e(b.avgReach)}</span>`}</div>
      <div class="creator-cost">от ${money(price(b))}</div>
    </a>
    ${isBuyer?`<a class="creator-cta" href="${href}" data-invite-blogger="${e(b.id)}">${icon("invitations",{size:17})}Пригласить</a>`:""}
  </article>`;
}
