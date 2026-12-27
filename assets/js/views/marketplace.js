import { icon } from "../components/icons.js";
import { safeLink } from "../services/conversationService.js";
import { actorKey, getState, getBlogger, getCampaign, demoCreatorId, submitApplication, updateApplication, setRecruitment, toggleFavorite, isFavorite } from "../store.js";
import { audienceBands, activeApplication, bookable, capacity, channelsOf, eligible, today } from "../services/marketRules.js";
import { placementPolicy } from "../services/placementPolicy.js";
import { recommendationService } from "../services/recommendationService.js";
import { reviewService } from "../services/reviewService.js";
import { escapeHtml as e, money, formatDate } from "../components/ui.js";
import { campaignThumbnail, profileAvatar, bindMediaFallbacks } from "../components/premium.js";
import { liquidSurface, liquidButton, liquidBottomSheet, liquidTab, premiumStatusWidget } from "../components/liquid.js";

const labels = {draft:"Черновик",published:"Набор открыт",paused:"На паузе",closed:"Набор закрыт",submitted:"Отправлен",reviewing:"На рассмотрении",accepted:"Принят",rejected:"Отклонён",withdrawn:"Отозван"};
const badge = status => `<span class="status ${["published","accepted"].includes(status)?"green":"blue"}">${labels[status] || "Черновик"}</span>`;
const field = (name, label, value="", type="text", attrs="") =>
  `<label class="field"><span>${e(label)}</span><input name="${name}" type="${type}" value="${e(value ?? "")}" ${attrs}></label>`;
export const recruitmentFields = (c={}) => `<div class="market-fields grid cols-2">
  ${field("brand","Бренд",c.brand)}
  ${field("format","Формат контента",c.format || "Короткое видео")}
  ${field("targetBloggerCount","Количество авторов",c.targetBloggerCount ?? 10,"number",'min="1" max="1000"')}
  ${field("maxPricePerBlogger","До, за одного автора ₽",c.maxPricePerBlogger ?? 20000,"number",'min="1"')}
  ${field("minAudience","Аудитория от",c.minAudience ?? 0,"number",'min="0"')}
  ${field("maxAudience","Аудитория до",c.maxAudience ?? 2000000,"number",'min="1"')}
  ${field("geography","Город или регион",c.geography)}
  ${field("niche","Тематика автора",c.niche)}
  <label class="field">Верификация<select name="verifiedOnly"><option value="no">Не требуется</option><option value="yes" ${c.verifiedOnly?"selected":""}>Только подтвержденные профили</option></select></label>
</div>`;

const candidateScore = (c,b) => {
  const base = recommendationService.bloggersForCampaign(c.id,getState().bloggers.length).find(x=>x.bloggerId===b?.id)?.matchScore || 0;
  const history = getState().deals.filter(d=>d.bloggerId===b?.id && d.stageIndex>=6).length;
  return Math.min(99,Math.round(base*.72)+(eligible(c,b)?16:0)+(b?.verified===true?5:0)+Math.min(6,history*2)+(placementPolicy.formats(b||{}).some(f=>c.format?.toLowerCase().includes(f.toLowerCase()))?4:0)+(c.niche && b?.category?.toLowerCase().includes(c.niche.toLowerCase())?5:0));
};
const minimum = c => Math.min(c.maxPricePerBlogger,capacity(c,getState().deals).budgetLeft);
const campaignLink = c => `#/campaigns/${e(c.id)}`;
function marketCard(c) {
  const {remaining} = capacity(c,getState().deals);
  const creator=getBlogger(demoCreatorId);
  return `<article class="market-card">
    <a href="${campaignLink(c)}">${campaignThumbnail({campaign:c,className:"market-cover"})}</a>
    <div class="market-card-body"><div class="market-kicker">${e(c.brand)} · ${e(c.category)} ${badge(c.recruitmentStatus)}</div>
    <a href="${campaignLink(c)}"><h2>${e(c.title)}</h2></a>
    <p class="meta">${e(c.geography || "Любой регион")} · ${e(channelsOf(c).join(", "))} · ${e(c.format)}</p>
    <div class="market-facts">${premiumStatusWidget("За автора, до",money(minimum(c)))}${premiumStatusWidget("Свободные места",remaining)}${premiumStatusWidget("Дедлайн",formatDate(c.deadline))}</div>
    <p class="market-fit">${icon("ai",{size:16})}Подходит на ${candidateScore(c,creator)}% · демо</p>
    <p class="meta">Общий бюджет ${money(c.budget)} · Аудитория ${c.minAudience.toLocaleString("ru")}–${c.maxAudience.toLocaleString("ru")}</p>
    <div class="button-row"><a class="btn" href="${campaignLink(c)}" data-apply-link>Откликнуться</a><button class="btn secondary" data-market-favorite="${e(c.id)}" aria-pressed="${isFavorite("campaigns",c.id)}">${isFavorite("campaigns",c.id)?"В избранном":"Сохранить"}</button></div></div></article>`;
}

function buyerRecruitment(state) {
  const listings=state.campaigns.filter(c=>c.visibility==="open").map(c=>({
    campaign:c,
    rows:state.applications.filter(a=>a.campaignId===c.id && activeApplication(a)),
  })).sort((a,b)=>b.rows.length-a.rows.length);
  const total=listings.reduce((n,x)=>n+x.rows.length,0);
  return `<section class="page market-page">
    <header class="mobile-page-title"><div><h1>Открытый набор</h1><p class="meta">Кампании · ${listings.length} &nbsp; Ожидают решения · ${total}</p></div>
      <a class="icon-button" href="#/campaigns" data-new-recruitment aria-label="Создать кампанию">${icon("plus")}</a></header>
    <div class="niche-rail"><button type="button" data-open-list="all" aria-pressed="true">Все</button>
      <button type="button" data-open-list="responses" aria-pressed="false">С откликами</button>
      <button type="button" data-open-list="published" aria-pressed="false">Идёт набор</button></div>
    <div class="market-results">
      ${listings.map(({campaign:c,rows})=>{
        const {remaining,budgetLeft}=capacity(c,state.deals);
        return `<a class="market-card" data-listing data-active="${bookable(c,state.deals)}" data-has-apps="${!!rows.length}" href="${campaignLink(c)}">
          ${campaignThumbnail({campaign:c,className:"market-cover"})}
          <div class="market-card-body">
            <div class="market-kicker">${e(c.brand)} ${badge(c.recruitmentStatus)}</div>
            <h2>${e(c.title)}</h2>
            <p class="meta">Свободно ${remaining} из ${c.targetBloggerCount} мест · Осталось ${money(budgetLeft)}</p>
            <div class="recruitment-link">
              ${rows.slice(0,3).map(a=>profileAvatar({person:getBlogger(a.bloggerId),size:"sm"})).join("")}
              <strong>${rows.length?`Отклики · ${rows.length}`:"Условия набора"}</strong>${icon("chevron",{size:17})}
            </div>
          </div></a>`;
      }).join("")}
      <p class="empty" data-no-open ${listings.length?"hidden":""}>Пока нет подходящих кампаний. <a class="text-link" href="#/campaigns">Все кампании</a></p>
    </div>
  </section>`;
}

function bindRecruitment() {
  const cards=[...document.querySelectorAll("[data-listing]")];
  const buttons=document.querySelectorAll("[data-open-list]");
  buttons.forEach(button=>button.onclick=()=>{
    const filter=button.dataset.openList;
    buttons.forEach(b=>b.setAttribute("aria-pressed",String(button===b)));
    cards.forEach(card=>card.hidden=filter==="published" ? card.dataset.active!=="true" : filter==="responses" && card.dataset.hasApps!=="true");
    document.querySelector("[data-no-open]").hidden=cards.some(card=>!card.hidden);
  });
  document.querySelector("[data-new-recruitment]")?.addEventListener("click",()=>sessionStorage.setItem("vbloge.openCampaignCreate","1"));
}

export const marketplaceView = {
  title:"Найти рекламу",
  render() {
    const state = getState();
    if (state.currentRole !== "blogger") return buyerRecruitment(state);
    const my = state.applications.filter(a=>a.bloggerId===demoCreatorId);
    const options = key => [...new Set(state.campaigns.filter(c=>c.visibility==="open").flatMap(c=>key==="platform"?channelsOf(c):[c[key]]).filter(Boolean))].sort().map(v=>`<option>${e(v)}</option>`).join("");
    const filters = [["category","Категория"],["platform","Площадка"],["geography","Регион"],["format","Формат"]];
    return `<section class="page market-page">
      <header class="mobile-page-title"><h1>Найти рекламу</h1><a href="#/favorites" class="icon-button" aria-label="Избранное">${icon("favorite")}</a></header>
      <nav class="button-row">${liquidTab({href:"#/marketplace",label:"Доступные заказы",active:true})}<a class="btn secondary" href="#/marketplace/applications">Мои отклики · ${my.length}</a></nav>
      <form class="liquid-surface market-filters"><div class="market-filter-bar"><label class="mobile-inline-search">${icon("search")}<input type="search" name="search" placeholder="Кампания или бренд" aria-label="Поиск"></label><button type="reset" class="btn secondary">Сбросить</button></div>
      <details><summary>${icon("filter",{size:17})}Фильтры и сортировка</summary><div class="grid cols-3">${filters.map(([key,label])=>`<label class="field">${label}<select name="${key}"><option value="">Все</option>${options(key)}</select></label>`).join("")}
      <label class="field">Размер аудитории<select name="band"><option value="">Любой</option>${audienceBands.map(([name],i)=>`<option value="${i}">${name}</option>`).join("")}</select></label>
      ${field("minPrice","Цена от, ₽","","number",'min="0"')}${field("deadline","Дедлайн до","","date")}
      <label class="field">Показывать<select name="saved"><option value="">Все</option><option value="1">Избранные</option></select></label>
      <label class="field">Сортировка<select name="sort"><option value="match">По соответствию (демо)</option><option value="price">По цене</option><option value="deadline">По сроку</option></select></label>
      </div></details></form><div class="niche-rail market-categories">${["",...new Set(state.campaigns.filter(c=>bookable(c,state.deals)).map(c=>c.category))].map(n=>`<button type="button" data-market-category="${e(n)}">${e(n || "Все")}</button>`).join("")}</div><div class="market-results" aria-live="polite"></div></section>`;
  },
  mount() {
    const filterKey = demoCreatorId === "mila-fresh" ? "vbloge.marketFilters" : `vbloge.marketFilters.${demoCreatorId}`;
    const form = document.querySelector(".market-filters");
    if (!form) return bindRecruitment();
    try { for (const [key,value] of Object.entries(JSON.parse(localStorage.getItem(filterKey)||"{}"))) if(form.elements[key]) form.elements[key].value=value; } catch {}
    const render = () => {
      const f=Object.fromEntries(new FormData(form));
      document.querySelectorAll("[data-market-category]").forEach(b=>b.setAttribute("aria-pressed",String(f.category===b.dataset.marketCategory)));
      localStorage.setItem(filterKey,JSON.stringify(f));
      const state=getState(), creator=getBlogger(demoCreatorId);
      const band=f.band!==""?audienceBands[Number(f.band)]:null;
      const rows=state.campaigns.filter(c=>bookable(c,state.deals) && eligible(c,creator)
        && !state.deals.some(d=>d.campaignId===c.id && d.bloggerId===creator.id)
        && !state.applications.some(a=>a.campaignId===c.id && a.bloggerId===creator.id && (activeApplication(a)||a.status==="accepted"))
        && (!f.search || `${c.title} ${c.brand}`.toLowerCase().includes(f.search.toLowerCase()))
        && (!f.category || f.category===c.category) && (!f.platform || channelsOf(c).includes(f.platform))
        && (!f.geography || f.geography===c.geography) && (!f.format || f.format===c.format)
        && (!f.minPrice || minimum(c)>=Number(f.minPrice)) && (!f.deadline || c.deadline<=f.deadline)
        && (!band || c.maxAudience>=band[1] && c.minAudience<=band[2]) && (!f.saved || isFavorite("campaigns",c.id)));
      rows.sort((a,b)=>f.sort==="price"?minimum(b)-minimum(a):f.sort==="deadline"?a.deadline.localeCompare(b.deadline):candidateScore(b,creator)-candidateScore(a,creator));
      document.querySelector(".market-results").innerHTML=rows.map(marketCard).join("") || '<p class="empty">Подходящих заказов пока нет. Измените фильтры или проверьте «Мои отклики».</p>';
      bindMediaFallbacks(document.querySelector(".market-results"));
    };
    document.querySelectorAll("[data-market-category]").forEach(button=>button.onclick=()=>{
      form.elements.category.value=button.dataset.marketCategory;
      render();
    });
    form.addEventListener("input",render);
    form.addEventListener("submit",event=>event.preventDefault());
    form.addEventListener("reset",()=>queueMicrotask(render));
    document.querySelector(".market-results").addEventListener("click",event=>{
      const save=event.target.closest("[data-market-favorite]");
      if(save){toggleFavorite("campaigns",save.dataset.marketFavorite);render();}
      if(event.target.closest("[data-apply-link]"))sessionStorage.setItem("vbloge.openApply","1");
    });
    render();
  }
};

function discussion(a) {
  return (a.messages || []).map(m=>{
    const mine=m.fromRole===(getState().currentRole || "buyer");
    const time=new Date(m.createdAt).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});
    return `<div class="message ${mine?"mine":""}"><p class="message-body">
      ${safeLink(m.text)?`<a class="text-link" href="${e(safeLink(m.text))}" target="_blank" rel="noopener noreferrer">${e(m.text)}</a>`:`<span>${e(m.text)}</span>`}
      <small>${e(time)}</small></p></div>`;
  }).join("") || '<p class="meta">Обсудите даты, стоимость и формат. Сообщения сохранятся в чате сделки.</p>';
}

function applicationCard(a, buyer, c) {
  const b=getBlogger(a.bloggerId);
  return `<article class="market-app" data-application-card="${e(a.id)}"><header>${buyer?profileAvatar({person:b,size:"md"}):campaignThumbnail({campaign:c,className:"ledger-cover"})}<div><strong>${e(buyer?b?.displayName||b?.name:c.title)}</strong><p class="meta">${e(a.platform)} · ${e(formatDate(a.availability))} · ${money(a.proposedPrice)}</p></div>${badge(a.status)}</header>
  ${buyer?`<p class="meta">Аудитория ${e(b?.audience)} · ER ${e(b?.engagement)} · охват ${e(b?.avgReach)} · рейтинг ${reviewService.averageRating(a.bloggerId)||"—"} · AI Match ${candidateScore(c,b)}% (демо)</p>`:""}
  <p>${e(a.message)}</p>${a.examples?`<p class="market-note">${safeLink(a.examples)?`<a class="text-link" href="${e(safeLink(a.examples))}" target="_blank" rel="noopener noreferrer">Открыть примеры работ ${icon("arrow",{size:16})}</a>`:`Работы · ${e(a.examples)}`}</p>`:""}${a.idea?`<p class="market-note">Идея: ${e(a.idea)}</p>`:""}
  <div class="button-row">${buyer?`<a class="btn secondary" href="#/bloggers/${e(a.bloggerId)}">Профиль и портфолио</a><label><input type="checkbox" data-compare="${e(a.id)}"> Сравнить</label>`:`<a class="btn secondary" href="${campaignLink(c)}">Кампания</a>`}
  ${a.resultingDealId?`<a class="btn" href="#/deals/${e(a.resultingDealId)}">Сделка и чат</a>`:""}
  ${activeApplication(a)?buyer?`<button class="btn" data-response="accept" data-id="${e(a.id)}">Принять</button>${a.status==="reviewing"?'<span class="status green">В подборке</span>':`<button class="btn secondary" data-response="shortlist" data-id="${e(a.id)}">В подборку</button>`}<button class="btn ghost" data-response="reject" data-id="${e(a.id)}">Отклонить</button>`:`<button class="btn ghost" data-response="withdraw" data-id="${e(a.id)}">Отозвать</button>`:""}</div>
  ${activeApplication(a)?`<details class="application-discussion">
    <summary>${icon("chat",{size:18})}Переписка по условиям <span>${a.messages?.length || ""}</span>${icon("chevron",{size:16})}</summary>
    <div class="discussion-stream" role="log">${discussion(a)}</div>
    <form data-app-message="${e(a.id)}">
      <input name="message" aria-label="Уточнить условия" placeholder="Уточнить условия" required maxlength="2000">
      <button class="send-chat" aria-label="Отправить сообщение">${icon("send",{size:20})}</button>
      <span role="alert" data-apply-feedback></span>
    </form>
  </details>`:""}</article>`;
}
export const myApplicationsView = {
  title:"Мои отклики",
  render() {
    const state=getState();
    if (state.currentRole!=="blogger") return buyerRecruitment(state);
    const rows=state.currentRole==="blogger"?state.applications.filter(a=>a.bloggerId===demoCreatorId && getCampaign(a.campaignId)):[];
    return `<section class="page market-panel"><header><a class="back-link" href="#/marketplace">← Найти рекламу</a><h1>Мои отклики</h1></header><p role="status" data-market-feedback></p>${rows.map(a=>applicationCard(a,false,getCampaign(a.campaignId))).join("") || '<p class="empty">Откликов пока нет.</p>'}</section>`;
  },
  mount(context) { if (getState().currentRole!=="blogger") bindRecruitment(); else bindMarket(context); },
};
export function campaignRecruitment(c) {
  if(c.visibility!=="open")return "";
  const state=getState(), buyer=state.currentRole!=="blogger";
  const rows=state.applications.filter(a=>a.campaignId===c.id && (buyer || a.bloggerId===demoCreatorId));
  const slots=capacity(c,state.deals), creator=getBlogger(demoCreatorId);
  const canApply=!buyer && bookable(c,state.deals) && eligible(c,creator) && !rows.some(a=>activeApplication(a)||a.status==="accepted")
    && !state.deals.some(d=>d.campaignId===c.id && d.bloggerId===demoCreatorId);
  const form=canApply?`<form class="form" data-apply-form><p>${e(c.title)} · ${e(c.format)} · до ${money(minimum(c))}</p><p class="meta">${e(c.requirements)} · ${slots.remaining} мест · до ${e(formatDate(c.deadline))}</p>
    ${field("proposedPrice","Цена, ₽",Math.min(Math.round(minimum(c)*.8),minimum(c)),"number",`required min="1" max="${minimum(c)}"`)}
    <label class="field">Площадка<select name="platform">${channelsOf(c).filter(v=>placementPolicy.platforms(creator).includes(v)).map(v=>`<option>${e(v)}</option>`).join("")}</select></label>
    ${field("availability","Дата публикации","","date",`required min="${today()}" max="${c.deadline}"`)}
    <label class="field">Сообщение<textarea name="message" required maxlength="2000"></textarea></label>${field("examples","Примеры работ или ссылки")}${field("idea","Идея интеграции (необязательно)")}
    <button type="button" class="btn secondary" data-draft-reply>Подготовить отклик по шаблону</button><p role="status" data-apply-feedback></p><button class="btn">Отправить отклик</button></form>`:"";
  const actions={draft:[["published","Опубликовать"]],published:[["paused","Пауза"],["closed","Закрыть набор"]],paused:[["published","Возобновить"],["closed","Закрыть набор"]],closed:[]};
  return liquidSurface(`<div class="section-title"><h2>${buyer?"Отклики блогеров":"Условия набора"}</h2>${badge(c.recruitmentStatus)}</div>
    <div class="market-facts">${premiumStatusWidget("Свободно",slots.remaining)}${premiumStatusWidget("Остаток бюджета",money(slots.budgetLeft))}${premiumStatusWidget("За автора до",money(c.maxPricePerBlogger))}</div>
    <p class="meta">${e(c.format)} · ${e(c.geography || "Любой регион")} · ${e(channelsOf(c).join(", "))} · аудитория ${new Intl.NumberFormat("ru-RU").format(c.minAudience || 0)}–${new Intl.NumberFormat("ru-RU").format(c.maxAudience)}${c.verifiedOnly?" · нужна верификация":""}</p><p role="status" data-market-feedback></p>
    ${buyer?`<div class="button-row">${(actions[c.recruitmentStatus]||[]).map(([value,label])=>`<button class="btn secondary" data-recruit="${value}">${label}</button>`).join("")}</div><div data-comparison hidden></div>`:""}
    ${canApply?`${liquidButton({label:"Откликнуться",attrs:"data-open-apply",iconName:"arrow"})}${liquidBottomSheet({id:"apply-sheet",title:"Отклик на кампанию",content:form})}`:!buyer&&!rows.length?'<p class="meta">Набор недоступен для вашего профиля или уже завершен.</p>':""}
    ${rows.sort((a,b)=>candidateScore(c,getBlogger(b.bloggerId))-candidateScore(c,getBlogger(a.bloggerId))).map(a=>applicationCard(a,buyer,c)).join("") || (buyer?'<p class="meta">Здесь появятся отклики после публикации.</p>':"")}`,"market-panel");
}
export function bindMarket({params={},router}) {
  const root=document.querySelector(".market-panel");
  if(!root)return;
  const dialog=root.querySelector("dialog");
  const feedback=root.querySelector("[data-market-feedback]");
  const refresh = () => router.replace(window.location.hash);
  const draftKey = `vbloge.application.${demoCreatorId}.${params.id}`;
  const noteKey=id=>"vbloge.terms."+actorKey()+"."+id;
  const target=sessionStorage.getItem("vbloge.openTerms");
  sessionStorage.removeItem("vbloge.openTerms");
  root.querySelectorAll("[data-application-card]").forEach(card=>{
    const id=card.dataset.applicationCard;
    const form=card.querySelector("[data-app-message]");
    if (form) {
      const field=form.elements.message;
      field.value=sessionStorage.getItem(noteKey(id)) || "";
      field.oninput=()=>sessionStorage.setItem(noteKey(id),field.value);
      const panel=card.querySelector("details");
      panel.ontoggle=()=>{
        if (panel.open) card.querySelector(".discussion-stream").scrollTop=card.querySelector(".discussion-stream").scrollHeight;
      };
      if (target===id || field.value) panel.open=true;
    }
    if (target===id) requestAnimationFrame(()=>requestAnimationFrame(()=>{
      (form || card).scrollIntoView({block:"center"});
    }));
  });
  const applyForm = root.querySelector("[data-apply-form]");
  const saveDraft = () => sessionStorage.setItem(draftKey,JSON.stringify(Object.fromEntries(new FormData(applyForm))));
  if (applyForm) {
    try {
      const draft = JSON.parse(sessionStorage.getItem(draftKey) || "{}");
      for (const field of applyForm.elements) if (field.name && Object.hasOwn(draft,field.name)) field.value = draft[field.name];
    } catch {sessionStorage.removeItem(draftKey);}
    applyForm.addEventListener("input",saveDraft);
  }
  if(dialog && sessionStorage.getItem("vbloge.openApply")==="1") dialog.showModal();
  sessionStorage.removeItem("vbloge.openApply");
  root.addEventListener("click",event=>{
    const button=event.target.closest("button");if(!button)return;
    try {
      if(button.matches("[data-open-apply]"))dialog.showModal();
      if(button.matches("[data-glass-close]"))dialog.close();
      if(button.dataset.recruit){setRecruitment(params.id,button.dataset.recruit);refresh();}
      if(button.dataset.response){const result=updateApplication(button.dataset.id,button.dataset.response);if(button.dataset.response==="accept")router.go(`/deals/${result.id}`);else refresh();}
      if(button.matches("[data-draft-reply]")){
        const form=button.form,c=getCampaign(params.id);
        form.elements.message.value=`Здравствуйте! Предлагаю ${c.format.toLowerCase()} для «${c.brand}» на площадке ${form.elements.platform.value}. Стоимость — ${money(form.elements.proposedPrice.value)}. Согласую сценарий до съёмки.`;
        form.elements.idea.value="Покажу продукт в реальном использовании и добавлю согласованный призыв к действию.";
        saveDraft();
        form.querySelector("[data-apply-feedback]").textContent="Черновик по шаблону. Проверьте цену и формулировки.";
      }
    } catch(error){feedback.textContent=error.message;}
  });
  root.addEventListener("change",event=>{
    if(!event.target.matches("[data-compare]"))return;
    const ids=[...root.querySelectorAll("[data-compare]:checked")].map(el=>el.dataset.compare);
    const comparison=root.querySelector("[data-comparison]");
    comparison.hidden=!ids.length;
    comparison.innerHTML=`<h3>Сравнение авторов</h3><div class="market-facts">${getState().applications.filter(a=>ids.includes(a.id)).map(a=>{const b=getBlogger(a.bloggerId);return premiumStatusWidget(b?.displayName||b?.name,`${money(a.proposedPrice)} · ER ${b?.engagement} · ${b?.audience}`);}).join("")}</div>`;
  });
  root.addEventListener("submit",event=>{
    if(!event.target.matches("[data-apply-form],[data-app-message]"))return;
    event.preventDefault();
    try {
      const fields=Object.fromEntries(new FormData(event.target));
      if(event.target.matches("[data-apply-form]")){submitApplication(params.id,fields);sessionStorage.removeItem(draftKey);dialog.close();router.go("/marketplace/applications");}
      else {
        const form=event.target;
        const id=form.dataset.appMessage;
        const result=updateApplication(id,"message",fields.message);
        const stream=form.parentElement.querySelector(".discussion-stream");
        stream.innerHTML=discussion(result);
        stream.scrollTop=stream.scrollHeight;
        form.parentElement.querySelector("summary span").textContent=result.messages.length;
        form.querySelector("[data-apply-feedback]").textContent="";
        form.reset();
        sessionStorage.removeItem(noteKey(id));
        form.elements.message.focus();
      }
    } catch(error){(event.target.querySelector("[data-apply-feedback]")||feedback).textContent=error.message;}
  });
}
