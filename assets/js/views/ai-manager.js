import { aiCampaignService } from "../services/aiCampaignService.js";
import { deadlineService } from "../services/deadlineService.js";
import { recommendationService } from "../services/recommendationService.js";
import { riskService } from "../services/riskService.js";
import { profileAvatar, campaignThumbnail } from "../components/premium.js";
import { actorKey, demoCreatorId, getBlogger, createInvitation, getState, isFavorite, toggleFavorite } from "../store.js";
import { emptyState, escapeHtml, money, pageHeader, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";

const bloggerRecommendation = (item, favorite) => `
  <article class="ai-match-row">
    <a class="ai-match-person" href="#/bloggers/${item.blogger.id}">
      ${profileAvatar({person:item.blogger,size:"md"})}
      <span>
        <strong>${escapeHtml(item.blogger.displayName || item.blogger.name)}</strong>
        <small>${escapeHtml([item.blogger.category,item.blogger.city].filter(Boolean).join(" · "))}</small>
      </span>
    </a>
    <div class="ai-match-metrics" aria-label="Ключевые показатели">
      <span><strong>${item.matchScore}%</strong>Подходит</span>
      <span><strong>${escapeHtml(item.er)}</strong>ER</span>
      <span><strong>${escapeHtml(item.cpm || "—")}</strong>CPM</span>
    </div>
    <div class="ai-match-actions">
      <button class="btn compact" type="button" data-ai-invite="${item.blogger.id}" data-campaign-id="${item.campaignId}">Пригласить</button>
      <button class="icon-btn ${favorite ? "is-active" : ""}" type="button" data-ai-favorite="${item.blogger.id}" aria-label="${favorite ? "Убрать из избранного" : "Добавить в избранное"}">${icon("favorite", { size: 18 })}</button>
    </div>
  </article>
`;

const actionCard = (action) => `
  <a class="recommendation-card ${action.tone}" href="${action.href}">
    <strong>${escapeHtml(action.title)}</strong>
    <span>${escapeHtml(action.text)}</span>
  </a>
`;

const riskCard = (risk) => `
  <a class="compact-card risk-card ${risk.level}" href="${risk.href}">
    <span>
      <strong>${escapeHtml(risk.title)}</strong>
      <small>${escapeHtml(risk.text)}</small>
    </span>
    ${statusBadge(risk.level === "rose" ? "Риск" : "Внимание")}
  </a>
`;

const deadlineCard = (deadline) => `
  <a class="compact-card" href="${deadline.href}">
    <span>
      <strong>${escapeHtml(deadline.campaign)}</strong>
      <small>${escapeHtml(deadline.blogger)} · ${escapeHtml(deadline.date)} · ${escapeHtml(deadline.action)}</small>
    </span>
    ${statusBadge(deadline.status)}
  </a>
`;

export const aiManagerView = {
  title: "AI-план кампании",
  render({ params }) {
    const state = getState();
    const creator = state.currentRole==="blogger";
    const own = state.deals.filter(d=>d.bloggerId===demoCreatorId);
    const overview = aiCampaignService.overview().filter(item=>!creator || own.some(d=>d.campaignId===item.campaign.id));
    const selectedOverview = overview.find(item=>item.campaign.id===params.id) || overview[0];
    if (!selectedOverview) return `<section class="page product-section"><h1>План интеграции</h1>
      <p>План появится, когда вы договоритесь о размещении.</p>
      <a class="btn" href="#/${creator?"marketplace":"campaigns"}">${creator?"Найти рекламу":"Мои кампании"}</a></section>`;
    const selectedCampaign = selectedOverview.campaign;
    const deal=own.find(item=>item.campaignId===selectedCampaign.id);
    const threads=state.chatThreads.filter(t=>t.campaignId===selectedCampaign.id && (!creator || t.bloggerId===demoCreatorId));
    const name=thread=> {
      const person=getBlogger(thread.bloggerId);
      return creator ? selectedCampaign.brand : person?.displayName || person?.name || thread.title;
    };
    const types=creator ? {clarify:"Уточнить задание",idea:"Предложить сценарий",check:"Запросить правки"} :
      {reminder:"Напомнить о сроке",invite:"Повторное размещение",brief:"Уточнить задание",report:"Запросить отчёт",complete:"Поблагодарить"};
    const plan = aiCampaignService.getPlan(selectedCampaign.id);
    const recommendedBloggers = recommendationService.bloggersForCampaign(selectedCampaign.id, 4);
    const risks = riskService.list({ campaignId: selectedCampaign.id, limit: 6 });
    const deadlines = deadlineService.list({ campaignId: selectedCampaign.id, limit: 5 });
    const messages = (state.aiGeneratedMessages || []).filter(m=>(m.actor || "buyer")===actorKey() && threads.some(t=>t.id===m.chatId));
    const actions = recommendationService.actionsForCampaign(selectedCampaign.id);
    const primaryAction = selectedOverview.recommendedAction || actions[0] || {
      href: `#/campaigns/${selectedCampaign.id}`,
      title: "Открыть кампанию",
    };

    return `
      <section class="page ai-manager-page">
        ${pageHeader({title: creator ? "План интеграции" : "План кампании"})}
        <div class="plan-select">
          ${campaignThumbnail({campaign:selectedCampaign,className:"plan-photo"})}
          <label class="field"><span class="meta">${escapeHtml(selectedCampaign.brand)}</span>
            <select data-plan-campaign aria-label="Выбрать кампанию">
              ${overview.map(({campaign:c})=>`<option value="${escapeHtml(c.id)}" ${c.id===selectedCampaign.id?"selected":""}>${escapeHtml(c.title)}</option>`).join("")}
            </select>
          </label>
        </div>
        <div class="product-disclosures ai-manager-details">
        <details class="product-disclosure" id="plan-message">
          <summary><span>${icon("chat",{size:18})}<strong>Подготовить сообщение</strong></span>${icon("chevron",{size:18})}</summary>
          <div class="disclosure-content">
            ${threads.length?`<form class="form ai-message-form" id="ai-message-form">
              <div class="grid cols-2">
                <label class="field">Кому<select name="chatId" id="ai-message-chat">
                  ${threads.map(t=>`<option value="${escapeHtml(t.id)}">${escapeHtml(name(t))}</option>`).join("")}
                </select></label>
                <label class="field">Задача<select id="ai-message-type" name="type">
                  ${Object.entries(types).map(([key,title])=>`<option value="${key}">${title}</option>`).join("")}
                </select></label>
              </div>
              <input type="hidden" name="campaignId" value="${escapeHtml(selectedCampaign.id)}">
              <button class="btn secondary" type="submit">Подготовить текст</button>
              <p class="meta">Черновик по шаблону. Перед отправкой его можно изменить в чате.</p>
            </form>`:`<p>Чат появится после согласования предложения.</p><a class="text-link" href="#/campaigns/${selectedCampaign.id}">Открыть кампанию</a>`}
            <div class="stack-list ai-generated-list">
              ${messages.slice(0,3).map(m=>`<article class="compact-card ai-generated-message">
                <strong>${escapeHtml(name(threads.find(t=>t.id===m.chatId)))} · ${escapeHtml(types[m.type] || "Сообщение")}</strong>
                <p>${escapeHtml(m.text)}</p>
                <div class="button-row">
                  <button class="btn" type="button" data-insert-message="${escapeHtml(m.id)}">Вставить в чат</button>
                  <button class="btn secondary" type="button" data-copy-message="${escapeHtml(m.text)}">Скопировать</button>
                </div>
              </article>`).join("")}
            </div>
            <p data-plan-error role="status"></p>
          </div>
        </details>
        </div>
        ${creator ? `<article class="smart-hero ai-manager-focus">
          <div class="smart-hero-content">
            <span class="status blue">Черновик по шаблону</span>
            <h2>План съёмки</h2>
            <p>${escapeHtml(deal.terms?.brief || selectedCampaign.requirements || selectedCampaign.description || deal.deliverable)}</p>
          </div>
          <div class="smart-hero-action">
            <a class="btn" href="#/ai" data-ai-mode="integration" data-ai-campaign="${selectedCampaign.id}">Составить план</a>
          </div>
          <a class="text-link" href="#/deals/${deal.id}">К условиям сделки</a>
        </article>` : `
        <article class="smart-hero ai-manager-focus">
          <div class="smart-hero-content">
            <span class="status blue">Рекомендация · демо</span>
            <h2>${escapeHtml(selectedOverview.attention)}</h2>
            <p>${escapeHtml(selectedCampaign.goal || selectedCampaign.description || plan.goal)}</p>
          </div>
          <div class="smart-hero-action">
            <a class="btn" href="${primaryAction.href}">${escapeHtml(primaryAction.title)}</a>
          </div>
          <div class="ai-focus-metrics">
            <span><small>Статус</small><strong>${escapeHtml(selectedCampaign.status)}</strong></span>
            <span><small>Прогноз</small><strong>${escapeHtml(selectedOverview.forecast.successProbability)}</strong></span>
            <span><small>Бюджет</small><strong>${money(selectedCampaign.budget)}</strong></span>
          </div>
        </article>

        <section class="product-section ai-recommendations-section">
          <div class="section-title">
            <div>
              <h2>Подходят лучше всего</h2>
              <p class="meta">Демо · тематика, цена и активность аудитории.</p>
            </div>
            <a class="text-link" href="#/bloggers">Все блогеры</a>
          </div>
          <div class="ai-match-list">
            ${recommendedBloggers.slice(0, 3).map((item) => bloggerRecommendation(item, isFavorite("bloggers", item.blogger.id))).join("")}
          </div>
        </section>

        <div class="product-disclosures ai-manager-details">
          <details class="product-disclosure">
            <summary><span>${icon("ai", { size: 18 })}<strong>План и прогноз</strong></span>${icon("chevron", { size: 18 })}</summary>
            <div class="disclosure-content">
              <div class="compact-facts">
                <div><span>Цель</span><strong>${escapeHtml(plan.goal)}</strong></div>
                <div><span>Формат</span><strong>${escapeHtml(plan.format)}</strong></div>
                <div><span>Охват</span><strong>${escapeHtml(selectedOverview.forecast.reach)}</strong></div>
                <div><span>Стоимость действия</span><strong>${escapeHtml(selectedOverview.forecast.cpa)}</strong></div>
              </div>
            </div>
          </details>

          <details class="product-disclosure">
            <summary><span>${icon("alert", { size: 18 })}<strong>Риски и сроки</strong><small>${risks.length + deadlines.length}</small></span>${icon("chevron", { size: 18 })}</summary>
            <div class="disclosure-content split-detail-list">
              <div class="stack-list">
                ${risks.length ? risks.map(riskCard).join("") : emptyState("Критичных рисков нет.")}
              </div>
              <div class="stack-list">
                ${deadlines.length ? deadlines.map(deadlineCard).join("") : emptyState("Ближайших сроков нет.")}
              </div>
            </div>
          </details>

          <details class="product-disclosure">
            <summary><span>${icon("arrow", { size: 18 })}<strong>Другие действия</strong><small>${actions.length}</small></span>${icon("chevron", { size: 18 })}</summary>
            <div class="disclosure-content">
            <div class="recommendation-grid">
                ${actions.map(actionCard).join("")}
            </div>
            </div>
          </details>

        </div>`}
      </section>
    `;
  },
  mount({ router }) {
    const selector=document.querySelector("[data-plan-campaign]");
    if (!selector) return;
    selector.onchange=()=>router.go("/ai-manager/"+selector.value);
    const panel=document.querySelector("#plan-message");
    const focus=sessionStorage.getItem("vbloge.planMessage");
    if (focus) {
      sessionStorage.removeItem("vbloge.planMessage");
      panel.open=true;
      const chat=panel.querySelector("#ai-message-chat");
      if (chat && [...chat.options].some(o=>o.value===focus)) chat.value=focus;
      const task=panel.querySelector("#ai-message-type");
      const latest=getState().aiGeneratedMessages?.find(m=>m.chatId===focus && (m.actor || "buyer")===actorKey());
      if (task && latest && [...task.options].some(o=>o.value===latest.type)) task.value=latest.type;
      requestAnimationFrame(()=>requestAnimationFrame(()=>panel.scrollIntoView({block:"start"})));
    }
    const error=document.querySelector("[data-plan-error]");
    if (getState().currentRole!=="blogger") aiCampaignService.sync();

    document.querySelectorAll("[data-ai-invite]").forEach((button) => {
      button.addEventListener("click", () => {
        try {
          createInvitation({
            bloggerId: button.dataset.aiInvite,
            campaignId: button.dataset.campaignId,
          });
        } catch (reason) {
          button.closest(".ai-match-actions").textContent=reason.message;
          return;
        }
        router.go("/invitations");
      });
    });

    document.querySelectorAll("[data-ai-favorite]").forEach((button) => {
      button.addEventListener("click", () => {
        toggleFavorite("bloggers", button.dataset.aiFavorite);
        router.replace(router.current());
      });
    });

    document.querySelector("#ai-message-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const draft=aiCampaignService.generateMessage({
        type: form.elements.type.value,
        campaignId: form.elements.campaignId.value,
        chatId: form.elements.chatId.value,
      });
      if (!draft) {error.textContent="Выберите диалог по этой кампании."; return;}
      sessionStorage.setItem("vbloge.planMessage",draft.chatId);
      router.replace(router.current());
    });

    document.querySelectorAll("[data-insert-message]").forEach((button) => {
      button.addEventListener("click", () => {
        try {
          const message = aiCampaignService.insertMessageToChat(button.dataset.insertMessage);
          if (message?.chatId) router.go(`/chat/${message.chatId}`);
          else error.textContent="Переписка недоступна для выбранной роли.";
        } catch (err) {
          error.textContent=err.name==="QuotaExceededError"?"Недостаточно места в браузере. Скопируйте текст вручную.":err.message;
        }
      });
    });

    document.querySelectorAll("[data-copy-message]").forEach((button) => {
      button.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(button.dataset.copyMessage || "");
          button.textContent = "Скопировано";
        } catch {
          button.textContent = "Выделите и скопируйте текст";
        }
      });
    });
  },
};
