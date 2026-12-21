import { sampleWorks } from "../services/studioService.js";
import { reviewService } from "../services/reviewService.js";
import { placementPolicy } from "../services/placementPolicy.js";
import { scoreService } from "../services/scoreService.js";
import { permissionService } from "../services/permissionService.js";
import { setRole, createInvitation, getBlogger, getCampaign, getDealsForBlogger, getState, isFavorite, toggleFavorite } from "../store.js";
import { emptyState, escapeHtml, formatDate, money, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { portfolioCard, profileAvatar } from "../components/premium.js";



const chipList = (items) => items.map((item) => `<span class="status blue">${escapeHtml(item)}</span>`).join("");

export const bloggerDetailView = {
  title: "Паспорт блогера",
  render({ params }) {
    const blogger = getBlogger(params.id);

    if (!blogger) return emptyState("Блогер не найден.");

    const state = getState();
    const displayName=blogger.displayName || blogger.name;
    const price=String(blogger.price || "").replace(/\d{4,}/g,value=>Number(value).toLocaleString("ru-RU"));
    const rating=reviewService.averageRating(blogger.id);
    const reviewItems=reviewService.listForTarget(blogger.id).map(r=>({author:r.fromRole==="buyer"?"Рекламодатель":"Блогер",text:r.comment,rating:r.rating}));
    const bloggerDeals = getDealsForBlogger(blogger.id);
    const campaigns = (blogger.campaignIds || []).map(getCampaign).filter(Boolean);
    const favorite = isFavorite("bloggers", blogger.id);
    const works = [...(blogger.uploads || []), ...(blogger.isDemo ? sampleWorks(blogger) : (blogger.portfolio || []).map(title=>({title,campaign:{title,category:blogger.category}})))];
    const score = scoreService.getBloggerScore(blogger);

    return `
      <section class="page blogger-mobile-profile">
        <header class="creator-profile-hero">
          <div class="creator-cover">
            <div class="creator-profile-portrait" style="view-transition-name:creator-${String(blogger.id).replace(/[^a-z0-9-]/gi,'')}">${profileAvatar({person:blogger,name:displayName,size:"xl",className:"full-portrait",loading:"eager"})}</div>
            <button class="icon-button creator-save ${favorite ? "selected" : ""}" type="button" id="favorite-blogger" aria-label="${favorite ? "Убрать из избранного" : "Добавить в избранное"}">${icon("favorite",{size:20})}</button>
            <div class="creator-caption"><span>${escapeHtml(blogger.category)} · ${escapeHtml(blogger.city)} ${rating?` · ★ ${rating.toFixed(1)}`:""}</span>
              <h1>${escapeHtml(displayName)} ${blogger.verified?icon("verified",{size:23}):""}</h1>
              <small>${escapeHtml(placementPolicy.platforms(blogger).join(" · "))} · ${escapeHtml(price)}</small>
            </div>
          </div>
          <div class="mobile-summary-card compact">
            <div><span>AI Score</span><strong>${score.score}</strong></div>
            <div><span>ER</span><strong>${escapeHtml(blogger.engagement)}</strong></div>
            <div><span>Аудитория</span><strong>${escapeHtml(blogger.audience)}</strong></div>
            <div><span>Охват</span><strong>${escapeHtml(blogger.avgReach)}</strong></div>
          </div>
          <p class="lead collapsed-text">${escapeHtml(blogger.tone)}</p>
          ${permissionService.canInvite() ? `<button class="btn detail-primary-action" type="button" id="open-invite"><span>Предложить сотрудничество</span>${icon("arrow", { size: 19 })}</button>` : '<a class="btn" href="#/marketplace">Найти рекламу</a>'}
        </header>

        <details class="product-disclosure" id="blogger-content" open>
          <summary><span><strong>Портфолио</strong><small>Работы · ${works.length}</small></span>${icon("chevron", { size: 18 })}</summary>
          <div class="disclosure-content grid cols-3 portfolio-grid">
            ${works.map(work => portfolioCard({...work,href: `#/bloggers/${blogger.id}`})).join("")}
          </div>
        </details>

        <section class="product-detail-section blogger-decision" id="blogger-overview">
          <div class="section-title"><h2>Почему подходит</h2><span class="status blue">${score.score}/100</span></div>
          <div class="stack-list">
            ${score.recommendations.slice(0, 1).map((item) => `<div class="inline-ai-tip"><span aria-hidden="true">${icon("ai", { size: 18 })}</span><strong>${escapeHtml(item)}</strong></div>`).join("")}
          </div>
          <p class="catalog-policy">AI Score — демо-оценка ER, охвата, отзывов и стабильности. Платное продвижение в расчет не входит.</p>
          <div class="button-row">${chipList([blogger.category, ...placementPolicy.platforms(blogger)])}<p class="catalog-policy">${escapeHtml(placementPolicy.note)}</p></div>
        </section>

        <section class="creator-terms"><h2>Условия размещения</h2><div><strong>${escapeHtml(price)}</strong><span>${escapeHtml(placementPolicy.formats(blogger).join(" · "))}</span></div><p>Объем, срок, маркировку и число правок согласуем в предложении. До съемки автор присылает сценарий; после публикации — ссылку и статистику.</p></section>
        <details class="product-disclosure" id="blogger-stats">
          <summary><span><strong>Статистика</strong><small>Аудитория и охваты</small></span>${icon("chevron", { size: 18 })}</summary>
          <div class="disclosure-content brief-grid">
            <div class="brief-block"><span>Аудитория</span><strong>${escapeHtml(blogger.audience)}</strong></div>
            <div class="brief-block"><span>Средний охват</span><strong>${escapeHtml(blogger.avgReach)}</strong></div>
            <div class="brief-block"><span>Сделки</span><strong>${bloggerDeals.length}</strong></div>
            <div class="brief-block"><span>Кампании</span><strong>${campaigns.length}</strong></div>
          </div>
        </details>

        <details class="product-disclosure" id="blogger-calendar">
          <summary><span><strong>Календарь</strong><small>${blogger.availableFrom?`Доступность с ${escapeHtml(formatDate(blogger.availableFrom))}`:"Ближайшие даты"}</small></span>${icon("chevron", { size: 18 })}</summary>
          <div class="disclosure-content stack-list">
            ${bloggerDeals.filter(d=>d.stageIndex<6).map(d=>`<div class="compact-card"><strong>${escapeHtml(d.campaign?.title)}</strong><small>${escapeHtml(formatDate(d.due))}</small></div>`).join("") || "<p>Нет запланированных размещений</p>"}
            ${(blogger.calendar || []).map((event) => `<div class="mobile-list-card"><span><strong>${escapeHtml(event)}</strong><small>запланировано</small></span>${statusBadge("Дата")}</div>`).join("")}
          </div>
        </details>

        <details class="product-disclosure" id="blogger-reviews">
          <summary><span><strong>Отзывы</strong><small>${reviewItems.length} последних</small></span>${icon("chevron", { size: 18 })}</summary>
          <div class="disclosure-content stack-list">
            ${reviewItems.map((item) => `<div class="mobile-list-card"><span><strong>${escapeHtml(item.author)} · ${item.rating}</strong><small>${escapeHtml(item.text)}</small></span></div>`).join("")}
          </div>
        </details>

        <div class="modal-backdrop" id="invite-modal" hidden>
          <form class="modal card pad form" id="invite-form">
            <div class="list-item">
              <div>
                <p class="eyebrow">Приглашение</p>
                <h2>${escapeHtml(blogger.displayName || blogger.name)}</h2>
              </div>
              <button class="btn secondary" type="button" id="close-invite">Закрыть</button>
            </div>
            <div class="field">
              <label for="invite-mode">Кампания</label>
              <select id="invite-mode" name="mode">
                <option value="existing">Выбрать существующую кампанию</option>
                <option value="new">Создать новую кампанию</option>
              </select>
            </div>
            <div class="field invite-existing">
              <label for="invite-campaign">Существующая кампания</label>
              <select id="invite-campaign" name="campaignId">
                ${state.campaigns.map((campaign) => `<option value="${campaign.id}">${escapeHtml(campaign.title)}</option>`).join("")}
              </select>
            </div>
            <div class="invite-new" hidden>
              <div class="grid cols-2">
                <div class="field"><label>Название</label><input name="title" value="Новая кампания для ${escapeHtml(blogger.displayName || blogger.name)}" /></div>
                <div class="field"><label>Бюджет</label><input name="budget" type="number" value="250000" /></div>
                <div class="field"><label>Площадка</label><input name="platform" value="${escapeHtml(blogger.channels.join(", "))}" /></div>
                <div class="field"><label>Категория</label><input name="category" value="${escapeHtml(blogger.category)}" /></div>
                <div class="field"><label>Дедлайн</label><input name="deadline" type="date" value="${new Date(Date.now()+14*86400000).toISOString().slice(0,10)}" /></div>
                <div class="field"><label>Вложения</label><input name="attachments" type="file" multiple /></div>
              </div>
              <div class="field"><label>Описание</label><textarea name="description">Интеграция с ${escapeHtml(blogger.displayName || blogger.name)} для новой кампании.</textarea></div>
              <div class="field"><label>Требования</label><textarea name="requirements">Сценарий, согласование, маркировка, отчет.</textarea></div>
            </div>
            <button class="btn" type="submit">Отправить приглашение</button>
          </form>
        </div>
      </section>
    `;
  },
  mount({ params, router }) {
    const modal = document.querySelector("#invite-modal");
    const form = document.querySelector("#invite-form");
    const mode = document.querySelector("#invite-mode");
    const existing = document.querySelector(".invite-existing");
    const newBlock = document.querySelector(".invite-new");
    const blogger = getBlogger(params.id);

    if (window.sessionStorage.getItem("vbloge.openInvite") === params.id && permissionService.canInvite()) {
      window.sessionStorage.removeItem("vbloge.openInvite");
      requestAnimationFrame(() => {
        if (modal) modal.hidden = false;
      });
    }

    document.querySelector("#favorite-blogger")?.addEventListener("click", () => {
      toggleFavorite("bloggers", params.id);
      router.replace(`/bloggers/${params.id}`);
    });
    document.querySelector("#open-invite")?.addEventListener("click", () => {
      if (!permissionService.canInvite()) return;
      modal.hidden = false;
      requestAnimationFrame(()=>modal.querySelector("button,input,select")?.focus());
    });
    document.querySelector("#close-invite")?.addEventListener("click", () => {
      modal.hidden = true;
    });
    const selectedCampaign = sessionStorage.getItem("vbloge.activeCampaign");
    if (selectedCampaign && [...(form?.elements.campaignId?.options || [])].some(option => option.value === selectedCampaign)) form.elements.campaignId.value = selectedCampaign;
    mode?.addEventListener("change", () => {
      const createNew = mode.value === "new";
      existing.hidden = createNew;
      newBlock.hidden = !createNew;
    });
    const requestKey=`offer-${params.id}-${Date.now()}`;
    modal?.addEventListener("click",event=>{if(event.target===modal)modal.hidden=true;});
    const controller=new AbortController();window.vblogeInviteController?.abort();window.vblogeInviteController=controller;
    document.addEventListener("keydown",event=>{if(event.key==="Escape" && !modal.hidden){modal.hidden=true;document.querySelector("#open-invite")?.focus();}if(event.key==="Tab"&&!modal.hidden){const items=[...modal.querySelectorAll("button,input,select,textarea,a")].filter(e=>!e.disabled&&e.getClientRects().length);if(event.shiftKey&&document.activeElement===items[0]){event.preventDefault();items.at(-1)?.focus();}else if(!event.shiftKey&&document.activeElement===items.at(-1)){event.preventDefault();items[0]?.focus();}}},{signal:controller.signal});
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!permissionService.canInvite()) return;
      const createNew = mode.value === "new";
      let invitation;
      try { invitation = createInvitation({
        requestKey,
        bloggerId: params.id,
        campaignId: createNew ? null : form.elements.campaignId.value,
        campaignDraft: createNew
          ? {
              title: form.elements.title.value.trim(),
              description: form.elements.description.value.trim(),
              budget: form.elements.budget.value,
              platform: form.elements.platform.value.trim(),
              category: form.elements.category.value.trim(),
              deadline: form.elements.deadline.value,
              requirements: form.elements.requirements.value.trim(),
              attachments: Array.from(form.elements.attachments.files || []).map((file) => file.name),
            }
          : null,
      });
      } catch(error) { let errorNode=form.querySelector("[data-invite-error]");if(!errorNode){errorNode=document.createElement("p");errorNode.dataset.inviteError="";errorNode.setAttribute("role","alert");form.append(errorNode);}errorNode.textContent=error.message;return; }
      const campaignTitle = createNew
        ? form.elements.title.value.trim()
        : getCampaign(form.elements.campaignId.value)?.title || "выбранная кампания";
      form.innerHTML = `
        <div class="invite-success"><button type="button" class="icon-button" data-offer-close aria-label="Закрыть подтверждение">${icon("close",{size:18})}</button>
          <span aria-hidden="true">${icon("check", { size: 18 })}</span>
          <h2>Приглашение отправлено</h2>
          <p>${escapeHtml(blogger.displayName || blogger.name)} получит приглашение по кампании «${escapeHtml(campaignTitle)}». Теперь ожидаем ответ блогера.</p>
          ${getState().demoMode?`<button type="button" class="btn" data-open-as-author>${icon("swap")}Ответить за автора</button>`:""}
          <div class="wizard-actions">
            <a class="btn" href="#/bloggers">Пригласить еще</a>
            <a class="btn secondary" href="#/invitations">Открыть приглашения</a>
          </div>
          <small class="meta">Статус: ожидаем ответ блогера.</small>
        </div>
      `;
      form.querySelector("[data-open-as-author]")?.addEventListener("click",()=>{
        setRole("blogger",blogger.id);
        router.go("/invitations");
      });
      form.querySelector("[data-offer-close]")?.addEventListener("click",()=>{modal.hidden=true;router.replace(`/bloggers/${params.id}`);});
    });
  },
};
