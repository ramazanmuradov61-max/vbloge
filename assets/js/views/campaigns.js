import { recruitmentFields } from "./marketplace.js";
import { marketFields } from "../services/marketRules.js";
import { campaignCard as renderCampaignCard } from "../components/product.js";
import { workflowEngine } from "../services/workflowEngine.js";
import { createCampaign, getState, isFavorite, toggleFavorite } from "../store.js";
import { escapeHtml, money, smartEmptyState, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { campaignThumbnail, premiumHero } from "../components/premium.js";



const campaignStatusLabel = (campaign) => workflowEngine.campaign(campaign)?.current?.title || campaign.status || "Создана";
const nextStepLabel = (campaign) => workflowEngine.campaign(campaign)?.next?.title || "Открыть кампанию";

const showSuccessToast = (text) => {
  const current = document.querySelector(".buyer-success-toast");
  current?.remove();
  const toast = document.createElement("div");
  toast.className = "buyer-success-toast";
  toast.textContent = text;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 1800);
};

const campaignCard = campaign => {
  const count = getState().applications.filter(a=>a.campaignId===campaign.id && ["reviewing","submitted"].includes(a.status)).length;
  const status = {published:"Набор открыт",draft:"Черновик",paused:"На паузе",closed:"Набор закрыт"}[campaign.recruitmentStatus] || campaignStatusLabel(campaign);
  const nextStep = count ? `Посмотреть отклики · ${count}` : campaign.recruitmentStatus==="draft"?"Опубликовать кампанию":nextStepLabel(campaign);
  return renderCampaignCard({campaign,status,nextStep,responses:count>0,progress:workflowEngine.campaign(campaign)?.progress || campaign.progress,favorite:isFavorite("campaigns",campaign.id)});
};

const createWizard = () => `
  <details class="card pad campaign-create buyer-wizard-shell" id="campaign-create">
    <summary>Создать рекламную кампанию</summary>
    <form class="form campaign-form buyer-wizard" id="campaign-form">
      <div class="wizard-progress" aria-label="Прогресс создания кампании">
        <span data-wizard-progress></span>
      </div>
      <div class="wizard-steps-label"><strong data-wizard-title>Шаг 1 из 5</strong><small data-wizard-hint>Идея кампании</small></div>

      <section class="wizard-step" data-wizard-step="1">
        <h2>Что хотите продвигать?</h2>
        <label class="field">Способ набора<select name="visibility"><option value="invite">Только по приглашению</option><option value="open">Открытая кампания</option></select></label>
        <div class="wizard-category-grid" aria-label="Категория">
          ${[["Красота","luma-beauty"],["Мода","fashion-edit"],["Еда","cafe-story"],["Образование","education-lab"],["Технологии","tech-studio"],["Спорт","nike-sneakers"]].map(([label,image]) => `<button class="wizard-category" type="button" data-category="${label}" aria-pressed="false"><img src="./assets/images/campaigns/${image}.jpg" alt="" loading="lazy" width="100" height="60" /><span>${label}</span></button>`).join("")}
        </div>
        <div class="field">
          <label for="campaign-title">Название</label>
          <input id="campaign-title" name="title" value="Кофейня «Двор»: завтраки в Махачкале" required />
        </div>
        <details class="wizard-more">
          <summary>Уточнить детали</summary>
          <div class="field">
            <label for="campaign-description">Короткое описание</label>
            <textarea id="campaign-description" name="description" required>Показать завтраки и уютное пространство кофейни в Махачкале, пригласить гостей на утренний сет.</textarea>
          </div>
          <div class="grid cols-2">
            <div class="field">
              <label for="campaign-category">Категория</label>
              <input id="campaign-category" name="category" value="Еда" required />
            </div>
            <div class="field">
              <label for="campaign-platform">Площадки</label>
              <input id="campaign-platform" name="platform" value="Telegram, Shorts" required />
            </div>
          </div>
        </details>
      </section>

      <section class="wizard-step" data-wizard-step="2" hidden>
        <h2>Какой результат нужен?</h2>
        <div class="wizard-goals">${["Продажи","Лиды","Охват","Подписчики","Запуск продукта","Другое"].map(goal => `<button type="button" data-goal="${goal}" aria-pressed="false">${goal}</button>`).join("")}</div>
        <div class="field">
          <label for="campaign-goal">Результат</label>
          <textarea id="campaign-goal" name="goal" required>Получить узнаваемость дропа, переходы на сайт и первые продажи по промокоду.</textarea>
        </div>
        <details class="wizard-more">
          <summary>Требования и срок</summary>
          <div class="field">
            <label for="campaign-requirements">Требования</label>
            <textarea id="campaign-requirements" name="requirements" required>Сценарий, маркировка рекламы, ссылка, промокод, отчет по охватам и кликам.</textarea>
          </div>

        </details>
      </section>

      <section class="wizard-step" data-wizard-step="3" hidden>
        <h2>Бюджет и сроки</h2>
        <div data-market-fields hidden>${recruitmentFields()}<p class="meta" data-market-estimate></p></div>
        <div class="field">
          <label for="campaign-budget">Бюджет</label>
          <input id="campaign-budget" name="budget" type="number" min="0" value="35000" required />
        </div>
          <div class="field">
            <label for="campaign-deadline">Дедлайн</label>
            <input id="campaign-deadline" name="deadline" type="date" value="${new Date(Date.now() + 14 * 86400000).toISOString().slice(0,10)}" required />
          </div>
        <details class="wizard-more">
          <summary>Добавить материалы</summary>
          <div class="field">
            <label for="campaign-attachments">Вложения</label>
            <input id="campaign-attachments" name="attachments" type="file" multiple />
          </div>
        </details>
      </section>

      <section class="wizard-step" data-wizard-step="4" hidden>
        <h2>AI собрал кампанию</h2>
        <div class="ai-campaign-preview">
          <article><span>Название</span><strong data-ai-title></strong></article>
          <article><span>ТЗ</span><p data-ai-brief></p></article>
          <article><span>KPI</span><p data-ai-kpi></p></article>
          <article><span>Форматы и бюджет</span><p data-ai-formats></p></article>
          <article><span>Рекомендация</span><p>Согласуйте сценарий до съемки. Для первого запуска распределите бюджет между 2–3 авторами.</p></article>
          <article><span>Блогеры</span><p data-ai-bloggers></p></article>
        </div>
      </section>

      <section class="wizard-step" data-wizard-step="5" hidden>
        <h2>Запустить?</h2>
        <div class="buyer-confirm-card">
          <strong data-confirm-title></strong>
          <span data-confirm-budget></span>
          <small data-confirm-next>Следующий шаг: пригласить блогеров</small>
        </div>
      </section>

      <div class="wizard-actions">
        <button class="btn secondary" type="button" data-wizard-prev>Назад</button>
        <button class="btn" type="button" data-wizard-next>Дальше</button>
        <p role="status" data-wizard-error></p><button class="btn" type="submit" data-wizard-submit hidden>Создать и подобрать блогеров</button>
      </div>
    </form>
  </details>
`;

export const campaignsView = {
  title: "Каталог кампаний",
  render() {
    const { campaigns, currentRole } = getState();
    const isBlogger = currentRole === "blogger";
    return `
      <section class="page mobile-campaigns buyer-journey-page">
        <header class="mobile-page-title">
          <div>
            <h1>${isBlogger ? "Доступные кампании" : "Мои кампании"}</h1>
            <p class="lead">${isBlogger ? "Выберите кампанию по бюджету и сроку." : `Всего · ${campaigns.length}`}</p>
          </div>
          ${isBlogger ? "" : `<a class="btn" href="#campaign-create">${icon("plus", { size: 18 })}<span>Создать</span></a>`}
        </header>

        ${isBlogger ? `<a class="btn" href="#/marketplace">Найти рекламу</a>` : ""}

        <section class="mobile-filter-bar buyer-search-strip">
          <label class="mobile-inline-search">
            <span aria-hidden="true">${icon("search", { size: 19 })}</span>
            <input type="search" placeholder="Найти кампанию" aria-label="Найти кампанию" data-campaign-search-input />
          </label>
          <div class="search-tools">
            <button class="search-chip active" type="button" data-campaign-filter="all">Все</button>
            <button class="search-chip" type="button" data-campaign-filter="bloggers">Набор</button>
            <button class="search-chip" type="button" data-campaign-filter="responses">Отклики</button>
            <button class="search-chip" type="button" data-campaign-filter="deadlines">Дедлайны</button>
          </div>
        </section>

        ${isBlogger ? "" : createWizard()}

        <div class="campaign-list">
          ${campaigns.length ? campaigns.map(campaignCard).join("") : smartEmptyState({ title: "Кампаний пока нет", text: "Создайте первую кампанию, и vbloge сразу предложит блогеров.", action: { href: "#campaign-create", label: "Создать кампанию" } })}
        </div>
        <div class="smart-state campaign-filter-empty" data-campaign-filter-empty hidden><strong>Ничего не найдено</strong><span>Измените запрос или выберите другой фильтр.</span></div>
      </section>
    `;
  },
  mount({ router }) {
    const searchInput = document.querySelector("[data-campaign-search-input]");
    const filterButtons = [...document.querySelectorAll("[data-campaign-filter]")];
    const campaignCards = [...document.querySelectorAll("[data-campaign-card]")];
    let activeFilter = "all";
    const applyCampaignFilters = () => {
      const query = searchInput?.value.trim().toLowerCase() || "";
      campaignCards.forEach((card) => {
        const status = card.dataset.campaignStatus;
        const matchesSearch = !query || card.dataset.campaignSearch.includes(query);
        const matchesFilter = activeFilter === "all"
          || (activeFilter === "bloggers" && /блогер|подбор|поиск|набор/.test(status))
          || (activeFilter === "responses" && card.dataset.responses==="true")
          || (activeFilter === "deadlines" && card.dataset.campaignDeadline === "true");
        card.hidden = !(matchesSearch && matchesFilter);
      });
      const empty = document.querySelector("[data-campaign-filter-empty]");
      if (empty) empty.hidden = campaignCards.some((card) => !card.hidden);
    };
    searchInput?.addEventListener("input", applyCampaignFilters);
    filterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        activeFilter = button.dataset.campaignFilter;
        filterButtons.forEach((item) => item.classList.toggle("active", item === button));
        applyCampaignFilters();
      });
    });

    const form = document.querySelector("#campaign-form");
    const wizard = document.querySelector("#campaign-create");
    if (wizard) {
      if (sessionStorage.getItem("vbloge.resumeWizard")==="yes") wizard.open=true;
      wizard.addEventListener("toggle",()=>{
        if (wizard.open) sessionStorage.setItem("vbloge.resumeWizard","yes");
        else sessionStorage.removeItem("vbloge.resumeWizard");
      });
    }
    if (form) {
      if (window.sessionStorage.getItem("vbloge.openCampaignCreate") === "1") {
        window.sessionStorage.removeItem("vbloge.openCampaignCreate");
        document.querySelector("#campaign-create").hidden=false;
        document.querySelector("#campaign-create").open=true;
        requestAnimationFrame(() => document.querySelector("#campaign-create")?.scrollIntoView({ behavior: "smooth", block: "start" }));
      }
      document.querySelectorAll('a[href="#campaign-create"]').forEach((link) => {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          document.querySelector("#campaign-create").hidden=false;
        document.querySelector("#campaign-create").open=true;
          document.querySelector("#campaign-create")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
      const draftKey = "vbloge.campaignDraft";
      try {
        const draft = JSON.parse(sessionStorage.getItem(draftKey) || "{}");
        Object.entries(draft).forEach(([key,value]) => { if(form.elements[key] && form.elements[key].type !== "file") form.elements[key].value = value; });
      } catch {
        sessionStorage.removeItem(draftKey); }
      form.querySelectorAll("[data-category]").forEach(button => button.addEventListener("click", () => {
        form.elements.category.value = button.dataset.category;
        form.querySelectorAll("[data-category]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        updateWizard();
      }));
      form.querySelectorAll("[data-goal]").forEach(button => button.addEventListener("click", () => {
        form.elements.goal.value = button.dataset.goal === "Другое" ? "" : button.dataset.goal;
        form.querySelectorAll("[data-goal]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
        updateWizard();
        if(button.dataset.goal === "Другое") form.elements.goal.focus();
      }));
      let step = 1;
      const maxStep = 5;
      const updateWizard = () => {
        const title = form.elements.title.value.trim() || "Новая кампания";
        const description = form.elements.description.value.trim() || "Описание кампании";
        const goal = form.elements.goal.value.trim() || "Узнаваемость, переходы и продажи";
        const platform = form.elements.platform.value.trim() || "Telegram";
        const budget = form.elements.budget.value || 0;

        form.querySelectorAll("[data-wizard-step]").forEach((node) => {
          node.hidden = Number(node.dataset.wizardStep) !== step;
        });
        form.querySelector("[data-wizard-progress]").style.width = `${(step / maxStep) * 100}%`;
        form.querySelector("[data-wizard-title]").textContent = `Шаг ${step} из ${maxStep}`;
        form.querySelector("[data-wizard-hint]").textContent = ["Идея кампании", "Цель и KPI", "Бюджет", "AI-план", "Подтверждение"][step - 1];
        form.querySelector("[data-wizard-prev]").hidden = step === 1;
        form.querySelector("[data-wizard-next]").hidden = step === maxStep;
        form.querySelector("[data-wizard-submit]").hidden = step !== maxStep;

        const fields = Object.fromEntries(new FormData(form));
        const open = fields.visibility === "open";
        form.querySelector("[data-market-fields]").hidden = !open;
        form.querySelector("[data-market-estimate]").textContent = `${fields.targetBloggerCount} × ${money(fields.maxPricePerBlogger)} = ${money(fields.targetBloggerCount * fields.maxPricePerBlogger)}. Фактические цены ограничены общим бюджетом.`;
        form.querySelector("[data-wizard-submit]").textContent = open ? "Сохранить черновик набора" : "Создать кампанию";
        const recommended = getState().bloggers.filter(blogger => blogger.category === form.elements.category.value);
        const candidates = recommended.length ? recommended : getState().bloggers;
        form.querySelector("[data-ai-bloggers]").textContent = candidates.slice(0,3).map(blogger => blogger.displayName || blogger.name).join(", ") + ". Уточните аудиторию и стоимость перед приглашением.";
        form.querySelector("[data-ai-formats]").textContent = `${platform} · ${money(budget)} · до ${form.elements.deadline.value}`;
        sessionStorage.setItem(draftKey, JSON.stringify(Object.fromEntries([...form.elements].filter(input => input.name && input.type !== "file").map(input => [input.name,input.value]))));
        form.querySelector("[data-ai-title]").textContent = title;
        form.querySelector("[data-ai-brief]").textContent = `${description} Цель: ${goal}.`;
        form.querySelector("[data-ai-kpi]").textContent = `Бюджет ${money(budget)}: охват, клики, ER и отчет по публикации.`;
        form.querySelector("[data-confirm-title]").textContent = title;
        form.querySelector("[data-confirm-budget]").textContent = `${platform} · ${money(budget)}`;
      };

      form.querySelector("[data-wizard-next]")?.addEventListener("click", () => {
        const fields = [...form.querySelectorAll(`[data-wizard-step="${step}"] input, [data-wizard-step="${step}"] textarea`)];
        const invalid = fields.find(field => !field.checkValidity());
        if (invalid) { invalid.closest("details")?.setAttribute("open", ""); invalid.reportValidity(); return; }
        try {
          if (step === 3) marketFields(Object.fromEntries(new FormData(form)));
          form.querySelector("[data-wizard-error]").textContent = "";
        } catch(error) { form.querySelector("[data-wizard-error]").textContent = error.message; return; }
        step = Math.min(maxStep, step + 1);
        updateWizard();
      });
      form.querySelector("[data-wizard-prev]")?.addEventListener("click", () => {
        step = Math.max(1, step - 1);
        updateWizard();
      });
      form.addEventListener("input", updateWizard);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        if(step!==maxStep)return;
        let created;
        try { created = createCampaign({
          ...Object.fromEntries(new FormData(form)),
          title: form.elements.title.value.trim(),
          description: `${form.elements.description.value.trim()}\n\nЦель: ${form.elements.goal.value.trim()}`,
          budget: form.elements.budget.value,
          platform: form.elements.platform.value.trim(),
          category: form.elements.category.value.trim(),
          deadline: form.elements.deadline.value,
          requirements: form.elements.requirements.value.trim(),
          attachments: Array.from(form.elements.attachments.files || []).map((file) => file.name),
        });
        } catch(error) { form.querySelector("[data-wizard-error]").textContent=error.message; return; }
        sessionStorage.setItem("vbloge.activeCampaign", created.id);
        sessionStorage.removeItem(draftKey);
        sessionStorage.removeItem("vbloge.resumeWizard");
        if(created.visibility==="open"){router.go(`/campaigns/${created.id}`);return;}
        showSuccessToast("Кампания создана. Открываю подбор блогеров.");
        window.setTimeout(() => router.go("/bloggers"), 650);
      });
      updateWizard();
    }

    document.querySelectorAll("[data-fav-campaign]").forEach((button) => {
      button.addEventListener("click", () => {
        toggleFavorite("campaigns", button.dataset.favCampaign);
        router.replace("/campaigns");
      });
    });
  },
};
