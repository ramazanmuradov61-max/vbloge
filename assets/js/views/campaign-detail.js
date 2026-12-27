import { formatDate, emptyState, escapeHtml, money, progressBar, statusBadge, productText } from "../components/ui.js";
import { demoCreatorId, getState, getBlogger, getCampaign, getDealsForCampaign, isFavorite, toggleFavorite } from "../store.js";
import { campaignRecruitment, recruitmentFields, bindMarket } from "./marketplace.js";
import { localPhoto,storageMessage } from "../components/localPhoto.js";
import { campaignService } from "../services/campaignService.js";
import { aiCampaignService } from "../services/aiCampaignService.js";
import { icon } from "../components/icons.js";
import { campaignThumbnail, profileAvatar } from "../components/premium.js";


const briefBlock = (title, text) => `
  <div class="brief-block">
    <span>${escapeHtml(title)}</span>
    <strong>${escapeHtml(productText(text || "Не задано"))}</strong>
  </div>
`;

export const campaignDetailView = {
  title: "Карточка кампании",
  render({ params }) {
    const campaign = getCampaign(params.id);
    if (!campaign) return emptyState("Кампания не найдена.");

    const isCreator = getState().currentRole === "blogger";
    const campaignDeals = getDealsForCampaign(campaign.id).filter(d=>!isCreator || d.bloggerId===demoCreatorId);
    const bloggers = (campaign.bloggerIds || []).filter(id=>!isCreator || id===demoCreatorId).map(getBlogger).filter(Boolean);
    const primaryDeal = campaignDeals.find((deal) => deal.id === campaign.primaryDealId) || campaignDeals[0];
    const favorite = isFavorite("campaigns", campaign.id);
    const aiBrief = aiCampaignService.improveBrief(campaign.id);
    const aiPlan = aiCampaignService.getPlan(campaign.id);
    const recruitment = campaign.visibility==="open";
    const primaryHref = primaryDeal ? `#/deals/${primaryDeal.id}` : "#/bloggers";
    const primaryLabel = primaryDeal ? "Продолжить сделку" : "Пригласить блогера";

    return `
      <section class="page campaign-detail-mobile product-detail-page">
        <header class="mobile-detail-hero product-detail-hero">
          <div class="campaign-detail-cover">
            ${campaignThumbnail({ campaign, className: "campaign-detail-media", loading: "eager" })}
            ${isCreator?"":`<label class="icon-button cover-picker" aria-label="Изменить обложку">
              ${icon("image")}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-cover-file></label>`}
            <button class="icon-button ${favorite ? "selected" : ""}" type="button" id="favorite-campaign" aria-label="${favorite ? "Убрать из избранного" : "Добавить в избранное"}">${icon("favorite", { size: 18 })}</button>
            <span class="campaign-detail-cover-status">${statusBadge(campaign.status)}</span>
          </div>
          <p role="status" data-cover-status hidden></p>
          <div class="mobile-detail-heading">
            <div>
              <p class="page-context">${escapeHtml(campaign.brand)}</p>
              <h1>${escapeHtml(productText(campaign.title))}</h1>
            </div>
          </div>
          <div class="detail-facts">
            <div><span>Бюджет</span><strong>${money(campaign.budget)}</strong></div>
            <div><span>Дедлайн</span><strong>${escapeHtml(formatDate(campaign.deadline))}</strong></div>
            <div><span>Прогресс</span><strong>${campaign.progress || 0}%</strong></div>
          </div>
          ${primaryDeal || (!isCreator && !recruitment) ? `<a class="btn detail-primary-action" href="${primaryHref}"><span>${primaryLabel}</span>${icon("arrow", { size: 19 })}</a>` : ""}
        </header>

        ${campaignRecruitment(campaign)}
        ${getState().currentRole!=="blogger" ? `<details class="product-disclosure"><summary>Редактировать кампанию</summary><form class="form disclosure-content" id="campaign-edit-form"><div class="field"><label for="edit-title">Название</label><input id="edit-title" name="title" value="${escapeHtml(campaign.title)}" required /></div><div class="grid cols-2"><div class="field"><label for="edit-budget">Бюджет, ₽</label><input id="edit-budget" name="budget" type="number" min="0" value="${campaign.budget}" required /></div><div class="field"><label for="edit-deadline">Дедлайн</label><input id="edit-deadline" name="deadline" type="date" value="${escapeHtml(campaign.deadline)}" /></div></div><div class="field"><label for="edit-platform">Формат и площадки</label><input id="edit-platform" name="platform" value="${escapeHtml(campaign.platform)}" /></div><div class="field"><label for="edit-brief">Техническое задание</label><textarea id="edit-brief" name="requirements">${escapeHtml(campaign.requirements)}</textarea></div>${campaign.visibility==="open"?`<label class="field">Категория<input name="category" value="${escapeHtml(campaign.category)}"></label><label class="field">Продукт<textarea name="description">${escapeHtml(campaign.description)}</textarea></label><label class="field">Цель<textarea name="goal">${escapeHtml(campaign.goal)}</textarea></label>${recruitmentFields(campaign)}`:""}<small class="meta">Изменения не меняют условия уже отправленных предложений.</small><button class="btn" type="submit">Сохранить изменения</button><p role="status" data-edit-status></p></form></details>` : ""}

        <section class="product-detail-section" id="campaign-main">
          <div class="section-title"><h2>Коротко</h2><a href="#/ai-manager/${campaign.id}">${icon("ai", { size: 16 })}План</a></div>
          <div class="brief-grid compact-brief-grid">
            ${briefBlock("Площадки", campaign.platform || campaign.channels?.join(", "))}
            ${briefBlock("Категория", campaign.category)}
          </div>
          ${progressBar(campaign.progress || 0)}
        </section>

        <details class="product-disclosure" id="campaign-brief">
          <summary><span><strong>Техническое задание</strong><small>Цель, формат, KPI и ограничения</small></span>${icon("chevron", { size: 18 })}</summary>
          <div class="brief-grid">
            ${briefBlock("Цель", campaign.goal || campaign.description)}
            ${briefBlock("Формат", campaign.platform || "Shorts / Telegram")}
            ${briefBlock("CTA", aiBrief.cta)}
            ${briefBlock("KPI", aiBrief.kpi)}
            ${briefBlock("Материалы", campaign.attachments?.length ? campaign.attachments.join(", ") : "Материалы еще не добавлены")}
            ${briefBlock("ТЗ кампании", campaign.requirements)}
            ${briefBlock("Рекомендации", aiBrief.restrictions)}
            <a class="btn secondary" href="#/ai" data-ai-campaign="${escapeHtml(campaign.id)}" data-ai-mode="${isCreator?"integration":"brief"}">${isCreator?"Подготовить интеграцию":"Подготовить бриф и сценарий"}</a>
          </div>
        </details>

        ${isCreator?"":`<section class="product-detail-section" id="campaign-bloggers">
          <div class="section-title"><h2>Блогеры</h2><a href="#/bloggers">Подобрать</a></div>
          <div class="stack-list">
            ${
              bloggers.length
                ? bloggers.slice(0, 3).map((blogger) => `<a class="mobile-list-card media-list-card" href="#/bloggers/${blogger.id}">${profileAvatar({ person: blogger, size: "sm", verified: blogger.verified===true })}<span><strong>${escapeHtml(blogger.displayName || blogger.name)}</strong><small>${escapeHtml(blogger.category)} · ER ${escapeHtml(blogger.engagement)}</small></span><span class="list-card-tail">${icon("chevron", { size: 17 })}</span></a>`).join("")
                : `<a class="mobile-list-card zero-empty-prompt" href="#/bloggers"><span><strong>Блогеры еще не выбраны</strong><small>Подберите авторов под бюджет и аудиторию.</small></span><span class="list-card-tail">${icon("arrow", { size: 18 })}</span></a>`
            }
          </div>
        </section>`}

        <details class="product-disclosure campaign-more">
          <summary><span><strong>Еще о кампании</strong><small>Чат, даты, отзывы и статистика</small></span>${icon("chevron", { size: 18 })}</summary>
          <div class="campaign-more-list">
            ${campaignDeals.map(d=>{
              const author=getBlogger(d.bloggerId);
              return `<a href="#/chat/${escapeHtml(d.chatId)}"><span>${isCreator?icon("chat",{size:18}):profileAvatar({person:author,size:"sm"})}<strong>${escapeHtml(isCreator?campaign.brand:author?.displayName || author?.name || "Блогер")}</strong></span><small>Чат по сделке</small>${icon("chevron",{size:17})}</a>`;
            }).join("") || '<p class="meta">Чат появится после согласования размещения.</p>'}
            <a href="#/calendar"><span>${icon("calendar", { size: 18 })}<strong>Календарь</strong></span><small>${escapeHtml(formatDate(campaign.deadline))}</small>${icon("chevron", { size: 17 })}</a>
            <a href="#/stats"><span>${icon("analytics", { size: 18 })}<strong>Статистика</strong></span><small>${campaignDeals.length} сделок · ${money(campaign.budget)}</small>${icon("chevron", { size: 17 })}</a>
          </div>
        </details>
      </section>
    `;
  },
  mount({ params, router }) {
    bindMarket({params,router});
    document.querySelector("[data-cover-file]")?.addEventListener("change",async event=>{
      const input=event.currentTarget, file=input.files[0];
      if (!file) return;
      const status=document.querySelector("[data-cover-status]");
      status.hidden=false;
      status.textContent="Подготовка фото…";
      try {
        const image=await localPhoto(file);
        if (!input.isConnected || input.files[0]!==file) return;
        campaignService.changeCover(params.id,image);
        router.replace(`/campaigns/${params.id}`);
      } catch(error) {status.textContent=storageMessage(error);input.value="";}
    });
    document.querySelector("#campaign-edit-form")?.addEventListener("submit",event=>{event.preventDefault();try{campaignService.update(params.id,Object.fromEntries(new FormData(event.currentTarget)));router.replace(`/campaigns/${params.id}`);}catch(error){document.querySelector("[data-edit-status]").textContent=error.message;}});
    document.querySelector("#favorite-campaign")?.addEventListener("click", () => {
      toggleFavorite("campaigns", params.id);
      router.replace(`/campaigns/${params.id}`);
    });
  },
};
