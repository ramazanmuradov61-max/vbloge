import { conversationFiles, mine, photoSource, safeLink } from "../services/conversationService.js";
import {getState} from "../store.js";
import {formatDate} from "../components/ui.js";
import { documentService } from "../services/documentService.js";
import { dealRoomService } from "../services/dealRoomService.js";
import { escrowService } from "../services/escrowService.js";
import { permissionService } from "../services/permissionService.js";
import { reportService } from "../services/reportService.js";
import { reviewService } from "../services/reviewService.js";
import { emptyState, escapeHtml, money, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { animatedTimeline, campaignThumbnail, profileAvatar } from "../components/premium.js";

const workflowStages = [
  { key: "invite", title: "Приглашение", match: [0, 1] },
  { key: "brief", title: "ТЗ", match: [2] },
  { key: "creative", title: "Креатив", match: [3, 4] },
  { key: "publish", title: "Публикация", match: [5] },
  { key: "payment", title: "Оплата", match: [6, 7, 8] },
  { key: "review", title: "Отзывы", match: [9] },
];

const safe = (value, fallback = "Не задано") => escapeHtml(String(value || fallback).replace(/Deal Room/g,"Сделка").replace(/escrow/gi,"демо-резерв"));

const statusTone = (deal, report, escrow) => {
  if (/правк|problem|ошиб|risk/i.test(`${deal.status} ${report.reviewStatus} ${escrow.paymentStatus}`)) return "orange";
  if (deal.review || Number(deal.stageIndex || 0) >= 6) return "green";
  if (Number(deal.stageIndex || 0) >= 2) return "blue";
  return "gray";
};

const countdown = (deal) => {
  const days = Math.ceil((new Date(`${deal.due}T23:59:59`) - Date.now()) / 86400000);
  return { label: Number(deal.stageIndex) >= 6 ? "Сделка завершена" : "До дедлайна", value: Number(deal.stageIndex) >= 6 ? "Готово" : Number.isFinite(days) ? days < 0 ? "Срок прошел" : days === 0 ? "Сегодня" : `${days} дн.` : "Без срока" };
};

const primaryStep = ({ deal, report, isBuyer, canPay, canApprove, canUploadMaterials, canUploadReport, canReview, canWithdraw }) => {
  const n=Number(deal.stageIndex || 0);
  const step=(title,text,action,actionType,owner)=>({title,text,action,actionType,owner,status:`Следующий шаг · ${owner}`});
  if(n>=6) return canReview ? step("Как прошло сотрудничество?","Результат принят. Поделитесь впечатлением — оценка обновит рейтинг.","Оставить отзыв","review",isBuyer?"Рекламодатель":"Блогер") : step("Сотрудничество завершено","Ваш отзыв сохранен. Условия, переписка и результат остаются в истории.","Открыть историю","history","Обе стороны");
  if(n===5) return isBuyer ? step("Результат принят","Осталось подтвердить демонстрационную выплату. Реальные деньги не списываются.","Завершить демо-сделку","release","Рекламодатель") : step("Результат принят рекламодателем","Ожидаем подтверждение демонстрационной выплаты.","Открыть переписку","activity","Рекламодатель");
  if(n===4 && /правк/i.test(deal.status || report.reviewStatus)) return isBuyer ? step("Результат на доработке","Автор видит запрос правок. Дождитесь новой версии результата.","Обсудить правки","activity","Блогер") : step("Внесите правки и отправьте новую версию","Уточните замечания в чате, обновите ссылку и комментарий к результату.","Отправить исправления","report","Блогер");
  if(n===4) return isBuyer ? step("Проверьте результат","Откройте ссылку и метрики ниже. Примите работу или запросите правки.","Принять работу","approve-report","Рекламодатель") : step("Результат на проверке","Рекламодатель проверяет публикацию и отчет. Следующий шаг — приемка или правки.","Открыть переписку","activity","Рекламодатель");
  if(n===3) return isBuyer ? step("Автор готовит результат","Согласованное ТЗ доступно ниже. Уточнения можно отправить в чате.","Открыть переписку","activity","Блогер") : step("Готово к отправке?","Добавьте ссылку на результат, показатели и короткий комментарий.","Отправить результат","report","Блогер");
  if(n===2) return isBuyer ? step("Условия подтверждены","Демонстрационный бюджет зарезервирован. Автор может добавить креатив.","Открыть переписку","activity","Блогер") : step("Подготовьте первый материал","Добавьте ссылку на креатив. После этого можно отправить итоговый результат.","Добавить креатив","materials","Блогер");
  if(n===1) return isBuyer ? step("Подтвердите условия и демо-оплату","Это проверка сценария: реальные платежи не выполняются, деньги не списываются.","Подтвердить демо-оплату","pay","Рекламодатель") : step("Участие подтверждено","Ждем подтверждения условий и демонстрационного бюджета рекламодателем.","Открыть переписку","activity","Рекламодатель");
  return step("Проверьте предложение","Для начала работы перейдите во входящие предложения.","Открыть предложения","invitations","Блогер");
};

const materialItem = (material) => `
  <a class="workflow-material" href="${escapeHtml(safeLink(material.url))}" target="_blank" rel="noreferrer">
    <span class="workflow-material-icon" aria-hidden="true">${icon(material.type === "link" ? "arrow" : "paperclip", { size: 18 })}</span>
    <span>
      <strong>${safe(material.title)}</strong>
      <small>${safe(material.comment || material.url)}</small>
    </span>
  </a>
`;

const documentItem = (document) => `
  <button class="workflow-material" type="button" data-document-id="${escapeHtml(document.id)}">
    <span class="workflow-material-icon" aria-hidden="true">${icon("paperclip", { size: 18 })}</span>
    <span>
      <strong>${safe(document.type)}</strong>
      <small>${safe(document.status)}</small>
    </span>
  </button>
`;

const participant = ({ label, name, meta, href, person, online = false }) => `
  <a class="workflow-participant" href="${href}">
    ${profileAvatar({ person: person || { name }, name, size: "sm", verified: label !== "AI", online })}
    <span><small>${escapeHtml(label)}</small><strong>${escapeHtml(name)}</strong><em>${escapeHtml(meta || "")}</em></span>
    ${icon("chevron", { size: 17 })}
  </a>
`;

const feedStatus = (item) => `
  <article class="workflow-feed-item event">
    <span class="workflow-feed-icon" aria-hidden="true">${icon("check", { size: 16 })}</span>
    <div>
      <strong>${safe(item.action)}</strong>
      <small>${safe(item.actor)} · ${safe(item.time || item.createdAt)}${item.meta && !/^(?:Deal Room|deal-|msg-)/i.test(item.meta) ? ` · ${safe(item.meta)}` : ""}</small>
    </div>
  </article>
`;

const feedMessage = (message,deal) => `
  <a class="workflow-feed-item" href="#/chat/${escapeHtml(deal.chatId)}">
    <span class="workflow-feed-icon">${icon("chat",{size:16})}</span>
    <div>
      <strong>${message.system?"vbloge":mine(message)?"Вы":permissionService.isBuyer()?safe(deal.blogger.displayName || deal.blogger.name):safe(deal.campaign.brand)}</strong>
      <p>${safe(message.text)}</p>
      <small>${safe(message.time,"")}</small>
    </div>
  </a>
`;

function fileStrip(files) {
  const photos=files.filter(f=>photoSource(f));
  return `${photos.length?`<div class="shared-grid">${photos.map((f,i)=>`
    <button type="button" data-work-photo="${i}" aria-label="Открыть фото ${i+1}">
      <img src="${photoSource(f,320)}" loading="lazy" alt="${safe(f.title,"Фото из чата")}">
    </button>`).join("")}</div>`:""}
    ${files.filter(f=>safeLink(f.url)).map(materialItem).join("")}`;
}

function bindPreviews(room) {
  const viewer=document.querySelector("#work-preview");
  if (!viewer) return;
  const text=viewer.querySelector("pre"), frame=viewer.querySelector("[data-work-image]");
  const download=viewer.querySelector("[download]");
  const photos=conversationFiles(room.deal.chat).filter(f=>photoSource(f));
  viewer.addEventListener("close",()=>{
    if(download.href.startsWith("blob:")) URL.revokeObjectURL(download.href);
    download.removeAttribute("href");
    frame.replaceChildren();
  });
  document.querySelectorAll("[data-work-photo],[data-document-id]").forEach(button=>{
    button.onclick=()=>{
      const record=room.documents.find(doc=>doc.id===button.dataset.documentId);
      const photo=photos[button.dataset.workPhoto];
      text.hidden=!record;
      frame.hidden=!photo;
      viewer.querySelector("h2").textContent=record?.type || photo?.title || "Фото из чата";
      if (record) {
        const preview=documentService.preview(record,room);
        text.textContent=preview.split("\n").slice(1).join("\n");
        download.href=URL.createObjectURL(new Blob([preview],{type:"text/plain;charset=utf-8"}));
        download.download=record.type+".txt";
      } else {
        const image=new Image();
        frame.replaceChildren(image);
        image.alt=photo.title || "Фото";
        image.src=photoSource(photo,960);
        download.href=image.src;
        download.download="vbloge-"+(photo.sample || "photo");
      }
      viewer.showModal();
      text.scrollTop=0;
    };
  });
}

const briefLine = (label, value) => `
  <div class="workflow-brief-line">
    <span>${escapeHtml(label)}</span>
    <strong>${safe(value)}</strong>
  </div>
`;

const reviewList = (reviews) =>
  reviews.length
    ? reviews
        .map(
          (review) => `
            <div class="workflow-review">
              <strong>${escapeHtml(review.rating)}/5 · ${review.fromRole === "buyer" ? "Рекламодатель" : "Блогер"}</strong>
              <small>${safe(review.comment)} · ${(review.tags || []).map(escapeHtml).join(", ")}</small>
            </div>
          `,
        )
        .join("")
    : `<div class="workflow-empty">Отзывов по сделке пока нет.</div>`;

export const dealDetailView = {
  title: "Сделка",
  render({ params }) {
    const room = dealRoomService.get(params.id);
    if (!room || !permissionService.canReplyChat(room.deal)) return emptyState("Сделка не найдена.");

    const { deal, escrow, report, brief, currentStageIndex, documents, activity, suggestions, messages } = room;
    const isBuyer = permissionService.isBuyer();
    const roleLabel = permissionService.label();
    const canPay = permissionService.canPay(deal);
    const canManageEscrow = permissionService.canManageEscrow(deal);
    const canApprove = permissionService.canApprove(deal);
    const canRequestChanges = permissionService.canRequestChanges(deal);
    const canUploadMaterials = permissionService.canUploadMaterials(deal);
    const canUploadReport = permissionService.canUploadReport(deal);
    const canReview = permissionService.canLeaveReview(deal);
    const canReplyChat = permissionService.canReplyChat(deal);
    const canWithdraw = permissionService.canWithdraw(deal);
    const step = primaryStep({ deal, report, isBuyer, canPay, canApprove, canUploadMaterials, canUploadReport, canReview, canWithdraw });
    const timer = countdown(deal);
    const tone = statusTone(deal, report, escrow);
    const paymentLabel = deal.stageIndex >= 6 ? "Выплачено" : escrow.frozen > 0 ? "В резерве" : "Ожидается";
    const effectiveStageIndex = Number.isFinite(Number(currentStageIndex)) ? Number(currentStageIndex) : Number(deal.stageIndex || 0);
    const compactTimeline = workflowStages.map((stage) => ({
      title: stage.title,
      state: stage.match.includes(effectiveStageIndex)
        ? "current"
        : Math.max(...stage.match) < effectiveStageIndex
          ? "completed"
          : "upcoming",
    }));
    const dealReviews = reviewService.listForDeal(deal.id);
    const feed = [
      ...activity.filter(item=>item.stage!=="чат" && !["a1","a2","a3"].some(key=>item.id===deal.id+"-"+key)).slice(0, 3).map((item) => ({ type: "event", item })),
      ...messages.slice(-2).map((item) => ({ type: "message", item })),
    ];

    return `
      <section class="page deal-os workflow-screen">
        <section class="workflow-hero workflow-card tone-${tone}">
          <div class="workflow-hero-toolbar">
            <span class="role-chip">${escapeHtml(roleLabel)}</span>
            ${getState().demoMode ? `<button class="switch-party" type="button" data-demo-person="${isBuyer?escapeHtml(deal.bloggerId):"buyer"}">${icon("swap",{size:15})}Войти как ${isBuyer?"блогер":"закупщик"}</button>`:""}
            <a class="icon-button" href="#/ai-manager/${deal.campaign.id}" aria-label="Открыть план кампании">${icon("ai", { size: 18 })}</a>
          </div>
          <div class="workflow-hero-content">
            <a href="#/campaigns/${deal.campaign.id}" aria-label="Кампания">${campaignThumbnail({ campaign: deal.campaign, className: "workflow-hero-media", loading: "eager" })}</a>
            <div class="workflow-hero-main">
              <h1><a href="#/campaigns/${deal.campaign.id}">${safe(deal.campaign.title)}</a></h1>
              <a class="workflow-author" href="#/bloggers/${deal.blogger.id}">${profileAvatar({ person: deal.blogger, size: "xs" })}${safe(deal.blogger.displayName || deal.blogger.name)}${icon("chevron",{size:15})}</a>
              <div class="workflow-badges">${statusBadge(deal.status)}</div>
            </div>
          </div>
          <div class="workflow-hero-facts">
            <div><span>Дедлайн</span><strong>${safe(formatDate(deal.due || deal.campaign.deadline))}</strong></div>
            <div><span>Стоимость</span><strong>${money(deal.amount)}</strong></div>
            <div><span>Оплата · демо</span><strong>${safe(paymentLabel)}</strong></div>
          </div>
        </section>

        <section class="workflow-current workflow-card">
          <div class="workflow-current-copy">
            <span class="workflow-kicker">${escapeHtml(step.status)}</span>
            <h2>${escapeHtml(step.title)}</h2>
            <p>${escapeHtml(step.text)}</p>
          </div>
          <div class="workflow-countdown">
            <span>${escapeHtml(timer.label)}</span>
            <strong>${escapeHtml(timer.value)}</strong>
          </div>
          <button class="btn workflow-primary-action" type="button" data-primary-action="${escapeHtml(step.actionType)}"><span>${escapeHtml(step.action)}</span>${icon("arrow", { size: 19 })}</button>
        </section>

        ${animatedTimeline(compactTimeline)}

        <section class="workflow-ai workflow-card">
          <span class="assistant-orb" aria-hidden="true">${icon("ai", { size: 19 })}</span>
          <div>
            <small>Подсказка</small>
            <strong>${isBuyer?"Бриф и сценарий":"План съёмки"}</strong>
            <span>${safe(deal.stageIndex>=6?"Сохраните отчёт и примеры работ в материалах сделки.":deal.stageIndex===4?"Сверьте ссылку, охват и условия размещения перед приёмкой.":"Согласуйте в чате первый кадр и текст перед публикацией.")}</span>
          </div>
          <a class="icon-button" href="#/ai" data-ai-campaign="${escapeHtml(deal.campaignId)}" data-ai-mode="${isBuyer ? "brief" : "integration"}" aria-label="Открыть помощник по интеграции">${icon("arrow", { size: 18 })}</a>
        </section>

        <section class="workflow-feed workflow-card" id="workflow-activity">
          <div class="workflow-section-head">
            <div>
              <span class="workflow-kicker">Лента</span>
              <h2>Активность сделки</h2>
            </div>
            <a href="#/chat/${deal.chatId}">Полный чат</a>
          </div>
          <div class="workflow-feed-list">
            ${feed.map((entry) => (entry.type === "message" ? feedMessage(entry.item,deal) : feedStatus(entry.item))).join("")}
          </div>
          <form class="workflow-message-form" id="deal-message-form">
            <input name="message" placeholder="Написать в сделку" required />
            <button class="btn secondary" type="submit" ${permissionService.disabledAttr(canReplyChat)}>Отправить</button>
          </form>
        </section>

        <section class="workflow-card" id="workflow-materials">
          <div class="workflow-section-head">
            <div>
              <span class="workflow-kicker">Материалы</span>
              <h2>Файлы и ссылки</h2>
            </div>
            ${statusBadge(report.reviewStatus)}
          </div>
          <div class="workflow-material-grid">
            ${documentItem(documents[0])}
            ${fileStrip(conversationFiles(deal.chat))}
            <details class="workflow-details"><summary>Документы · демо</summary>
              ${documents.slice(1).map(documentItem).join("")}
            </details>
          </div>
          <dialog id="work-preview" aria-labelledby="work-preview-title">
            <header class="section-title"><h2 id="work-preview-title"></h2><form method="dialog"><button class="icon-button" aria-label="Закрыть">${icon("close")}</button></form></header>
            <div data-work-image></div><pre hidden></pre>
            <a class="btn secondary" download>Скачать</a>
          </dialog>
          ${canUploadMaterials ? `<details class="workflow-details" id="add-work">
            <summary>Добавить материал</summary>
            <form class="form material-form" id="material-form">
              <div class="field"><label>Название</label><input name="title" placeholder="Креатив, ссылка или файл" required /></div>
              <div class="field"><label>Ссылка на материал</label><input type="url" pattern="https?://.*" name="url" placeholder="https://..." required /></div>
              <div class="field"><label>Комментарий</label><input name="comment" placeholder="Что важно учесть" /></div>
              <button class="btn secondary" type="submit" ${permissionService.disabledAttr(canUploadMaterials)}>Сохранить материал</button>
              <p role="alert"></p>
            </form>
          </details>` : `<a class="text-link" href="#/chat/${deal.chatId}">Перейти к обсуждению ${icon("arrow",{size:16})}</a>`}
        </section>

        <details class="workflow-card workflow-collapsible">
          <summary>Согласованные условия и ТЗ</summary>
          <div class="workflow-section-head">
            <div><h2>Коротко по заданию</h2></div>
            <a href="#/campaigns/${deal.campaign.id}">Кампания</a>
          </div>
          <div class="workflow-brief-grid">
            ${briefLine("Формат", deal.terms?.format || deal.campaign.platform)}
            ${briefLine("Цель", deal.terms?.brief || deal.deliverable || brief?.task || deal.campaign.goal)}
            ${briefLine("Сценарий", brief?.scenario)}
            ${briefLine("Призыв к действию", brief?.cta)}
            ${briefLine("KPI", brief?.kpi)}
            ${briefLine("Ограничения", brief?.restrictions)}
            ${briefLine("Формат отчета", brief?.report)}
          </div>
        </details>

        <details class="workflow-card workflow-collapsible" id="workflow-report">
          <summary>Отчёт</summary>
          <div class="workflow-section-head">
            <div><h2>Публикация и метрики</h2></div>
            ${statusBadge(report.reviewStatus)}
          </div>
          <form class="form workflow-report-form" id="deal-report-form">
            <div class="field"><label>Ссылка на публикацию</label><input type="url" required pattern="https?://.*" name="publicationUrl" value="${safe(report.publicationUrl, "")}" placeholder="https://..." /></div>
            <div class="workflow-report-grid">
              <div class="field"><label>Охват</label><input name="reach" value="${safe(report.reach, "")}" placeholder="420 000" /></div>
              <div class="field"><label>Просмотры</label><input name="views" value="${safe(report.views, "")}" placeholder="610 000" /></div>
              <div class="field"><label>Клики</label><input name="clicks" value="${safe(report.clicks, "")}" placeholder="12 400" /></div>
              <div class="field"><label>ER</label><input name="er" value="${safe(report.er, "")}" placeholder="5,8%" /></div>
            </div>
            <div class="field"><label>Комментарий блогера</label><textarea name="comment">${safe(report.comment, "")}</textarea></div>
            <div class="workflow-inline-actions">
              <button class="btn secondary" type="submit" ${permissionService.disabledAttr(canUploadReport)}>Отправить отчет</button>
              <button class="btn ghost" type="button" data-report-action="approve" ${permissionService.disabledAttr(canApprove)}>Утвердить</button>
              <button class="btn ghost" type="button" data-report-action="revisions" ${permissionService.disabledAttr(canRequestChanges)}>Правки</button>
            </div>
          </form>
        </details>

        <details class="workflow-card workflow-collapsible">
          <summary>Участники</summary>
          <div class="workflow-participants">
            ${participant({ label: "Закупщик", name: "Анна Морозова", meta: deal.campaign.brand, href: "#/company", person: { id: "anna-morozova", name: "Анна Морозова" }, online: true })}
            ${participant({ label: "Блогер", name: deal.blogger.displayName || deal.blogger.name, meta: `${deal.blogger.category || "Автор"} · ${deal.blogger.engagement || ""}`, href: `#/bloggers/${deal.blogger.id}`, person: deal.blogger, online: true })}

          </div>
        </details>

        <details class="workflow-card workflow-finance workflow-collapsible">
          <summary>Оплата</summary>
          <div class="workflow-section-head">
            <div><h2>Демонстрационная оплата</h2><p class="demo-payment-note">Демо: платежный провайдер не подключен, деньги не списываются и не переводятся.</p></div>
            ${statusBadge(paymentLabel)}
          </div>
          <div class="escrow-premium-widget" aria-hidden="true">
            <span class="escrow-object"><i></i><i></i><b>₽</b></span>
            <span><small>Демонстрационный резерв</small><strong>${money(escrow.frozen || escrow.amount)}</strong></span>
          </div>
          <div class="workflow-finance-grid">
            <div><span>Сумма</span><strong>${money(escrow.amount)}</strong></div>
            <div><span>Комиссия</span><strong>${money(escrow.serviceFee)}</strong></div>
            <div><span>Заморожено</span><strong>${money(escrow.frozen)}</strong></div>
            <div><span>К выплате</span><strong>${money(escrow.availablePayout)}</strong></div>
          </div>
          <div class="workflow-inline-actions">
            <button class="btn ghost" type="button" data-escrow-action="confirm" ${permissionService.disabledAttr(canManageEscrow)}>Подтвердить</button>
            <button class="btn ghost" type="button" data-escrow-action="revisions" ${permissionService.disabledAttr(canRequestChanges)}>Правки</button>
            <button class="btn ghost" type="button" data-escrow-action="release" ${permissionService.disabledAttr(canManageEscrow)}>Выплатить</button>
          </div>
        </details>

        <details class="workflow-card workflow-collapsible">
          <summary>Отзыв</summary>
          <form class="form" id="review-form">
            <div class="field">
              <label for="deal-rating">Оценка</label>
              <select id="deal-rating" name="rating">
                <option value="5">5 · отлично</option>
                <option value="4">4 · хорошо</option>
                <option value="3">3 · нормально</option>
                <option value="2">2 · есть проблемы</option>
                <option value="1">1 · плохо</option>
              </select>
            </div>
            <div class="field"><label for="deal-review">Комментарий</label><textarea required id="deal-review" name="review">${safe(deal.review, "")}</textarea></div>
            <div class="field"><label for="deal-review-tags">Теги</label><input id="deal-review-tags" name="tags" value="${isBuyer ? "быстро отвечает, качественный контент, соблюдает сроки" : "четкое ТЗ, быстрая оплата, профессионально"}" /></div>
            <button class="btn secondary" type="submit" ${permissionService.disabledAttr(canReview)}>Сохранить отзыв</button>
            <div class="workflow-reviews">${reviewList(dealReviews)}</div>
          </form>
        </details>
      </section>
    `;
  },

  mount({ params, router }) {
    if (!document.querySelector(".workflow-screen")) return;
    const room=dealRoomService.get(params.id);
    bindPreviews(room);
    if (!permissionService.canUploadReport(room.deal)) {
      document.querySelectorAll("#deal-report-form input,#deal-report-form textarea").forEach(field=>field.readOnly=true);
    }
    if (!permissionService.canLeaveReview(room.deal)) {
      document.querySelectorAll("#review-form input,#review-form textarea,#review-form select").forEach(field=>field.disabled=true);
    }
    const reload = (message="Действие сохранено. Следующий шаг обновлен.") => {sessionStorage.setItem("vbloge.dealFeedback",message);router.replace(`/deals/${params.id}`);};
    const feedback=sessionStorage.getItem("vbloge.dealFeedback");
    if(feedback){sessionStorage.removeItem("vbloge.dealFeedback");const toast=document.createElement("div");toast.className="deal-confirmation";toast.setAttribute("role","status");toast.textContent=feedback;document.body.append(toast);setTimeout(()=>toast.remove(),2600);}
    const scrollTo = (selector) => {
      const target = document.querySelector(selector);
      if (!target) return;
      if(selector === "#workflow-materials") return scrollTo("#add-work");
      let parent = target;
      while(parent) { if(parent.tagName === "DETAILS") parent.open = true; parent = parent.parentElement; }
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      target.querySelector("input, textarea")?.focus({preventScroll:true});
    };

    document.querySelector("[data-primary-action]")?.addEventListener("click", (event) => {
      const action = event.currentTarget.dataset.primaryAction;
      if(action==="release"){escrowService.release(params.id);reload("Демо-сделка завершена. Теперь можно оставить отзыв.");return;}
      if(action==="invitations"){router.go("/invitations");return;}
      if (action === "pay") {
        try {
          escrowService.pay(params.id);
          reload("Средства зарезервированы. Можно начать работу.");
        } catch(error) {
          const link=document.createElement("a");
          link.href="#/wallet";
          link.className="btn secondary";
          link.textContent=error.message;
          event.currentTarget.replaceWith(link);
        }
        return;
      }
      if (action === "approve-report") {
        reportService.approve(params.id);
        reload();
        return;
      }
      if (action === "withdraw") {
        if (!permissionService.canWithdraw(dealRoomService.get(params.id)?.deal)) return;
        dealRoomService.sendQuickMessage(params.id, "Запрашиваю выплату по завершенной сделке.");
        reload();
        return;
      }
      if (action === "next-stage") {
        if (!permissionService.isBuyer()) return;
        dealRoomService.nextStage(params.id);
        reload();
        return;
      }
      if (action === "materials") scrollTo("#workflow-materials");
      if (action === "report") scrollTo("#workflow-report");
      if (action === "review") scrollTo("#review-form");
      if (action === "activity") router.go("/chat/"+room.deal.chatId);
      if (action === "history") scrollTo("#workflow-activity");
    });

    document.querySelectorAll("[data-escrow-action]").forEach((button) => {
      button.addEventListener("click", () => {
        const action = button.dataset.escrowAction;
        if (button.disabled) return;
        if (action === "confirm") escrowService.confirm(params.id);
        if (action === "revisions") escrowService.requestRevisions(params.id);
        if (action === "release") escrowService.release(params.id);
        reload();
      });
    });

    document.querySelector("#material-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!permissionService.canUploadMaterials(dealRoomService.get(params.id)?.deal)) return;
      const form = event.currentTarget;
      if (!safeLink(form.elements.url.value)) {
        form.querySelector("[role=alert]").textContent="Укажите действующую ссылку на материал.";
        return;
      }
      dealRoomService.addMaterial(params.id, {
        title: form.elements.title.value.trim(),
        url: form.elements.url.value.trim(),
        comment: form.elements.comment.value.trim(),
      });
      reload();
    });

    document.querySelector("#deal-report-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!permissionService.canUploadReport(dealRoomService.get(params.id)?.deal)) return;
      const form = event.currentTarget;
      reportService.submit(params.id, {
        publicationUrl: form.elements.publicationUrl.value.trim(),
        reach: form.elements.reach.value.trim(),
        views: form.elements.views.value.trim(),
        clicks: form.elements.clicks.value.trim(),
        er: form.elements.er.value.trim(),
        comment: form.elements.comment.value.trim(),
      });
      reload();
    });

    document.querySelectorAll("[data-report-action]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.disabled) return;
        if (button.dataset.reportAction === "approve") reportService.approve(params.id);
        if (button.dataset.reportAction === "revisions") reportService.requestRevisions(params.id);
        reload();
      });
    });

    document.querySelector("#deal-message-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!permissionService.canReplyChat(dealRoomService.get(params.id)?.deal)) return;
      const form = event.currentTarget;
      const chatId = dealRoomService.sendQuickMessage(params.id, form.elements.message.value);
      if (chatId) router.go("/chat/"+chatId);
    });

    document.querySelector("#review-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!permissionService.canLeaveReview(dealRoomService.get(params.id)?.deal)) return;
      const form = event.currentTarget;
      reviewService.add({
        dealId: params.id,
        rating: form.elements.rating.value,
        comment: form.elements.review.value.trim(),
        tags: form.elements.tags.value.split(",").map((tag) => tag.trim()).filter(Boolean),
      });
      dealRoomService.saveReview(params.id, form.elements.review.value.trim());
      reload();
    });

    document.querySelector("#ai-generate-message")?.addEventListener("click", () => {
      dealRoomService.sendQuickMessage(params.id, "AI: предлагаю зафиксировать статус, дедлайн и следующий шаг по сделке.");
      reload();
    });

    document.querySelector("#ai-check-report")?.addEventListener("click", () => {
      dealRoomService.refreshAi(params.id);
      reload();
    });
  },
};
