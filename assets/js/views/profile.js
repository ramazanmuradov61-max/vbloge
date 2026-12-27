import { demoCreatorId, getBlogger, getDealsForBlogger, getState, setRole } from "../store.js";
import { profileEditor, workEditor, bindProfileEditor } from "../components/profileEditor.js";
import { sampleWorks } from "../services/studioService.js";
import { roleSwitcher, profileHeader } from "../components/product.js";
import { analyticsService } from "../services/analyticsService.js";
import { companyService } from "../services/companyService.js";
import { reviewService } from "../services/reviewService.js";
import { scoreService } from "../services/scoreService.js";
import { escapeHtml, money, pageHeader, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { campaignThumbnail, portfolioCard, profileAvatar } from "../components/premium.js";

const disclosure = ({ title, meta, content, open = false }) => `
  <details class="product-disclosure" ${open ? "open" : ""}>
    <summary><span><strong>${escapeHtml(title)}</strong><small>${escapeHtml(meta)}</small></span>${icon("chevron", { size: 18 })}</summary>
    <div class="disclosure-content">${content}</div>
  </details>
`;

export const profileView = {
  title: "Профиль",
  render() {
    const { currentRole, user } = getState();
    const isBlogger = currentRole === "blogger";
    const blogger = getBlogger(demoCreatorId);
    const bloggerChannels = Array.isArray(blogger?.channels) ? blogger.channels : [];
    const bloggerPortfolio = [...(blogger.uploads || []), ...(blogger?.isDemo ? sampleWorks(blogger) : (blogger?.portfolio || []).map(title=>({title})))];
    const bloggerDeals = getDealsForBlogger(demoCreatorId);
    const bloggerReviews = reviewService.listForTarget(demoCreatorId);
    const bloggerScore = scoreService.getBloggerScore(blogger);
    const completionRate = bloggerDeals.length ? Math.round((bloggerDeals.filter((deal) => deal.stageIndex >= 6).length / bloggerDeals.length) * 100) : 0;
    const company = companyService.current();
    const analytics = analyticsService.getDashboard();
    const roleLabel = isBlogger ? "Блогер" : "Закупщик";

    const overviewContent = isBlogger
      ? `
          <p class="lead">${escapeHtml(blogger.tone)}</p><p class="meta">${escapeHtml(blogger.audienceProfile)}</p>
          <div class="button-row">${[blogger.category, ...bloggerChannels].filter(Boolean).map((item) => `<span class="status blue">${escapeHtml(item)}</span>`).join("")}</div>
          <div class="profile-secondary-metrics">
            <div><span>CPM</span><strong>${escapeHtml(blogger.cpm)}</strong></div>
            <div><span>Ответ</span><strong>2 часа</strong></div>
            <div><span>Завершено</span><strong>${completionRate}%</strong></div>
          </div>
        `
      : `
          <p class="lead">${escapeHtml(company.company.description)}</p>
          <div class="profile-secondary-metrics">
            <div><span>Финансы</span><strong>${escapeHtml(company.company.financeStatus)}</strong></div>
            <div><span>Команда</span><strong>${company.members.length}</strong></div>
            <div><span>Успешно</span><strong>${analytics.successfulDeals}</strong></div>
          </div>
        `;

    const workContent = isBlogger
      ? `
          <div class="stack-list">
            ${bloggerDeals.length
              ? bloggerDeals.map((deal) => `<a class="compact-card" href="#/deals/${deal.id}"><span><strong>${escapeHtml(deal.campaign?.title || deal.campaignTitle || deal.number || "Сделка")}</strong><small>${money(deal.amount || deal.budget || 0)} · ${escapeHtml(deal.status || "в работе")}</small></span>${statusBadge(deal.status || "в работе")}</a>`).join("")
              : `<a class="compact-card" href="#/campaigns"><span><strong>Сделок пока нет</strong><small>Выберите подходящую кампанию.</small></span>${icon("chevron", { size: 17 })}</a>`}
          </div>
        `
      : `
          <div class="stack-list">
            ${company.campaigns.map((campaign) => `<a class="compact-card profile-campaign-row" href="#/campaigns/${campaign.id}">${campaignThumbnail({ campaign, className: "profile-campaign-thumb" })}<span><strong>${escapeHtml(campaign.title)}</strong><small>${money(campaign.budget)} · ${escapeHtml(campaign.status)}</small></span>${statusBadge(campaign.status)}</a>`).join("")}
          </div>
        `;

    const reviewsContent = isBlogger
      ? `<div class="stack-list">${bloggerReviews.length ? bloggerReviews.map((review) => `<div class="compact-card"><span><strong>${review.rating}/5</strong><small>${escapeHtml(review.comment)} · ${(review.tags || []).map(escapeHtml).join(", ")}</small></span></div>`).join("") : `<div class="empty">Отзывы появятся после завершенных сделок.</div>`}</div>`
      : `<div class="stack-list">${company.reviews.map((review) => `<div class="compact-card"><span><strong>${review.rating}/5</strong><small>${escapeHtml(review.comment)} · ${(review.tags || []).map(escapeHtml).join(", ")}</small></span></div>`).join("")}</div>`;

    return `
      <section class="page profile-page">
        ${pageHeader({
          title: "Профиль",
          lead: isBlogger ? "Как вас видят бренды." : "Компания и команда",
          actions: `<button type="button" class="icon-button" aria-label="Редактировать профиль" data-profile-edit>${icon("edit")}</button><a class="icon-button" href="#/settings" aria-label="Настройки">${icon("settings")}</a>`,
        })}

        ${profileEditor(blogger,company.company)}
        ${roleSwitcher(currentRole)}

        ${profileHeader({companyIdentity:!isBlogger,person:isBlogger?blogger:{id:"anna-morozova",name:user.name},name:isBlogger?(blogger.displayName||blogger.name):company.company.name,subtitle:isBlogger?blogger.city:user.name,rating:isBlogger?blogger.status:`Рейтинг ${company.rating}`,metrics:isBlogger?[{label:"AI Score",value:bloggerScore.score},{label:"ER",value:blogger.engagement},{label:"Охват",value:blogger.avgReach},{label:"Рейтинг",value:reviewService.averageRating(demoCreatorId)||"—"}]:[{label:"Кампании",value:company.campaigns.length},{label:"Бюджет",value:money(analytics.totalBudget)},{label:"Сделки",value:analytics.dealsCount}]})}

        <a class="compact-card" href="#/ai"><span><strong>${isBlogger ? "Помощник по интеграциям" : "Брифы и сценарии"}</strong><small>${isBlogger ? "Подача, согласование и ответы на вопросы" : "Подготовить задачу для автора"}</small></span>${icon("arrow",{size:18})}</a>
        ${disclosure({ title: isBlogger ? "О профиле" : "О компании", meta: isBlogger ? "Аудитория и направления" : "Описание и финансы", content: overviewContent, open: true })}
        ${isBlogger ? disclosure({ title: "Портфолио", open:true, meta: `Работы · ${bloggerPortfolio.length}`, content: `${workEditor(blogger)}<div class="grid cols-3 portfolio-grid">${bloggerPortfolio.map(work => portfolioCard({...work,href:"#/profile"})).join("")}</div>` }) : ""}
        ${disclosure({ title: isBlogger ? "Сделки" : "Кампании", meta: isBlogger ? `${bloggerDeals.length} в истории` : `${company.campaigns.length} активных`, content: workContent })}
        <div class="profile-tools">${[["wallet","Кошелёк","wallet"],["calendar","Календарь","calendar"],["stats","Аналитика","analytics"],["favorites","Избранное","favorite"]].map(([href,title,key])=>`<a href="#/${href}">${icon(key)}${title}${icon("chevron",{size:15})}</a>`).join("")}</div>
        ${disclosure({ title: "Отзывы", meta: isBlogger ? `${bloggerReviews.length} последних` : `${company.reviews.length} последних`, content: reviewsContent })}
        ${isBlogger
          ? disclosure({ title: "Календарь", meta: "Сроки и доступность", content: `<a class="btn secondary" href="#/calendar">Открыть календарь</a>` })
          : disclosure({ title: "Команда", meta: `${company.members.length} сотрудника`, content: `<div class="stack-list">${company.members.map((member) => `<div class="compact-card"><span><strong>${escapeHtml(member.name)}</strong><small>${escapeHtml(member.role)}</small></span></div>`).join("")}</div>` })}
      </section>
    `;
  },
  mount({ router }) {
    bindProfileEditor(router);
    document.querySelectorAll("[data-role-switch]").forEach((button) => {
      button.addEventListener("click", () => {
        const role = button.dataset.roleSwitch;
        setRole(role);
        const current = document.querySelector(".role-toast");
        current?.remove();
        const toast = document.createElement("div");
        toast.className = "role-toast success";
        toast.textContent = `Роль: ${role === "blogger" ? "Блогер" : "Закупщик"}`;
        document.body.append(toast);
        window.setTimeout(() => toast.remove(), 1400);
        router.replace("/profile");
      });
    });
  },
};
