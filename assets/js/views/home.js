import { campaignThumbnail, aiSuggestionCard, dealStatusWidget, premiumHero, profileAvatar } from "../components/premium.js";
import { demoCreatorId, getBlogger, getDeal, getCampaign, unreadCount, enrichDeal, getState, setRole } from "../store.js";
import { liquidSegmentedControl } from "../components/liquid.js";
import { quickAction } from "../components/product.js";
import { actionCenterService } from "../services/actionCenterService.js";
import { activeApplication, bookable, eligible } from "../services/marketRules.js";
import { escapeHtml, money } from "../components/ui.js";
import { icon } from "../components/icons.js";

const productText = value => String(value || "").replace(/Escrow/gi,"Средства в резерве");

function campaignPrint(campaign) {
  return campaignThumbnail({campaign,className:"studio-print",loading:"eager"});
}
function creatorPrint(creator) {
  return profileAvatar({person:creator,size:"xl",className:"studio-print",loading:"eager"});
}
export function photoStack(campaign = null) {
  const people = getState().bloggers;
  return `<div class="photo-stack">
    ${creatorPrint(people.find(p=>p.mediaKey==="anton") || people[1])}
    ${creatorPrint(people.find(p=>p.mediaKey==="daria") || people[2])}
    ${campaign ? campaignPrint(campaign) : creatorPrint(people[0])}
    <span class="print-stamp">${icon(campaign?"invitations":"favorite",{size:22})}</span>
  </div>`;
}

const showRoleToast = (label) => {
  const current = document.querySelector(".role-toast");
  current?.remove();
  const toast = document.createElement("div");
  toast.className = "role-toast success";
  toast.textContent = `Роль: ${label}`;
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), 1500);
};

const actionCenterItem = (item) => `
  <a class="action-center-card ${escapeHtml(item.tone)}" href="${escapeHtml(item.href)}">
    <span class="action-center-icon" aria-hidden="true">${icon(item.tone === "critical" ? "alert" : item.tone === "success" ? "check" : "arrow", { size: 18 })}</span>
    <span class="action-center-copy">
      <small>${escapeHtml(productText(item.source))}</small>
      <strong>${escapeHtml(productText(item.title))}</strong>
    </span>
    <span class="action-center-arrow" aria-hidden="true">${icon("chevron", { size: 18 })}</span>
  </a>
`;

const miniDeal = (deal) => dealStatusWidget({ deal, campaign: deal.campaign, blogger: deal.blogger });

const miniMessage = thread => {
  const last = getState().messages[thread.id]?.at(-1);
  const campaign = getCampaign(thread.campaignId || getDeal(thread.dealId)?.campaignId);
  const creator = getBlogger(thread.bloggerId || getDeal(thread.dealId)?.bloggerId);
  const isBlogger = getState().currentRole === "blogger";
  const count = unreadCount(thread.id);
  return `<a class="home-message-row" href="#/chat/${thread.id}">
    ${isBlogger ? campaignThumbnail({campaign,className:"home-chat-brand"}) : profileAvatar({person:creator,size:"sm"})}
    <span class="home-message-copy"><strong>${escapeHtml(isBlogger ? campaign?.brand : creator?.displayName || creator?.name)}</strong>
    <small>${escapeHtml(last?.text || thread.subtitle || "Открыть переписку")}</small></span>
    <span class="list-card-tail"><small>${escapeHtml(last?.time || "")}</small>${count?`<b class="unread-badge">${count}</b>`:icon("chevron",{size:18})}</span>
  </a>`;
};

const emptyPrompt = ({ title, text, href, action }) => `
  <a class="mobile-list-card zero-empty-prompt" href="${escapeHtml(href)}">
    <span>
      <strong>${escapeHtml(productText(title))}</strong>
      <small>${escapeHtml(productText(text))}</small>
    </span>
    <span class="status blue">${escapeHtml(productText(action))}</span>
  </a>
`;

export const homeView = {
  title: "Главная",
  render() {
    const state = getState();
    const isBlogger = state.currentRole === "blogger";
    const person = getBlogger(demoCreatorId);
    const mine = deal => !isBlogger || deal.bloggerId === demoCreatorId;
    const visibleDeals = state.deals.filter(d=>mine(d) && d.stageIndex<6).map(enrichDeal);
    const incoming = state.invitations.filter(i=>i.bloggerId===demoCreatorId && i.status==="Pending");
    const recentThreads = state.chatThreads.filter(t=>!isBlogger || getDeal(t.dealId)?.bloggerId===demoCreatorId).slice(0,2);
    const active = visibleDeals.filter(d=>isBlogger ? [2,3].includes(d.stageIndex) || /правк/i.test(d.status) : [1,4,5].includes(d.stageIndex) && !/правк/i.test(d.status));
    const applicants = state.applications.filter(activeApplication);
    const firstOffer = getCampaign(incoming[0]?.campaignId);
    const available = state.campaigns.find(c=>bookable(c,state.deals) && eligible(c,person)
      && !state.deals.some(d=>d.campaignId===c.id && d.bloggerId===person.id)
      && !applicants.some(a=>a.campaignId===c.id && a.bloggerId===person.id));
    const open = state.campaigns.filter(c=>c.visibility==="open" && c.recruitmentStatus==="published");
    const waiting = isBlogger ? incoming.length : applicants.length;
    const name = isBlogger ? (person?.displayName || person?.name) : state.user.name;
    const actionsDue = active.length + waiting;
    const actionItems = actionCenterService.list({ role: state.currentRole, limit: 30 })
      .filter(item => item.source !== "Совет" && item.tone !== "success" && item.href !== "#/notifications").slice(0, 2);
    const spotlight = isBlogger ? firstOffer || active[0]?.campaign || available : null;
    const hero = !isBlogger ? {
      kicker: "Каталог авторов",title:"Блогеры для кампании",actionLabel:"Найти блогера",actionHref:"#/bloggers",
    } : firstOffer ? {
      kicker:"Новое приглашение",title:firstOffer.title,actionLabel:"Посмотреть",actionHref:"#/invitations",
    } : active.length ? {
      kicker:"В работе",title:active[0].campaign.title,actionLabel:"Открыть сделку",actionHref:`#/deals/${active[0].id}`,
    } : {kicker:"Открытый набор",title:"Кампании для вас",actionLabel:"Найти рекламу",actionHref:"#/marketplace"};
    const actions = isBlogger
      ? [
          { href: "#/marketplace", icon: "compass", title: "Реклама" },
          { href: "#/invitations", icon: "invitations", title: "Приглашения" },
          { href: "#/deals", icon: "deals", title: "Сделки" },
          { href: "#/chat", icon: "chat", title: "Чаты" },
        ]
      : [
          { href: "#/campaigns", icon: "campaigns", title: "Кампании" },
          { href: "#/invitations", icon: "invitations", title: "Приглашения" },
          { href: "#/deals", icon: "deals", title: "Сделки" },
          { href: "#/chat", icon: "chat", title: "Чаты" },
        ];

    const reviewCampaign = open.find(c=>applicants.some(a=>a.campaignId===c.id));
    const reviewCount = applicants.filter(a=>a.campaignId===reviewCampaign?.id).length;
    const recentDeals = [...new Map([...active,...visibleDeals].map(d=>[d.campaignId,d])).values()].slice(0,2);
    return `
      <section class="page mobile-home zero-friction-home">
        <header class="mobile-home-top">
          <div>
            <h1>Добрый день, ${escapeHtml(name?.split(" ")[0] || "Анна")}</h1>
            <p class="lead">${actionsDue ? `Ждут ответа · ${waiting} &nbsp; / &nbsp; Сделки в работе · ${visibleDeals.length}` : "Все задачи на сегодня выполнены"}</p>
          </div>
          ${liquidSegmentedControl(state.currentRole)}
        </header>

        ${premiumHero({...hero,visual:"studio",artwork:photoStack(spotlight)})}

        <section class="mobile-action-grid zero-quick-actions">
          ${actions.map(a=>quickAction({href:a.href,title:a.title,iconName:a.icon})).join("")}
        </section>

        ${!isBlogger && reviewCampaign ? `<section class="mobile-section response-preview">
          <div class="section-title"><h2>Отклики блогеров</h2><a href="#/campaigns/${reviewCampaign.id}">Все · ${reviewCount} ${icon("chevron",{size:15})}</a></div>
          <a class="response-feature" href="#/campaigns/${reviewCampaign.id}">
            ${campaignThumbnail({campaign:reviewCampaign,className:"response-media",loading:"eager"})}
            <span class="response-caption"><small>${escapeHtml(reviewCampaign.brand)}</small><strong>${escapeHtml(reviewCampaign.title)}</strong>
            <span class="people-line">${applicants.filter(a=>a.campaignId===reviewCampaign.id).slice(0,3).map(a=>profileAvatar({person:getBlogger(a.bloggerId),size:"xs"})).join("")}${reviewCount>3?`<b>+${reviewCount-3}</b>`:""}</span></span>
            ${icon("chevron",{size:18})}
          </a></section>` : `<section class="mobile-section smart-action-center">
          <div class="section-title"><h2>Требуют внимания</h2><a href="#/notifications">Все</a></div>
          <div class="action-center-grid">${actionItems.map(actionCenterItem).join("") || emptyPrompt({title:"Новых задач нет",text:"Посмотрите ближайшие даты",href:"#/calendar",action:"Календарь"})}</div></section>`}

        <section class="mobile-section">
          <div class="section-title">
            <h2>Сделки в работе</h2>
            <a href="#/deals">Все</a>
          </div>
          <div class="premium-list">
            ${
              visibleDeals.length
                ? recentDeals.map(miniDeal).join("")
                : emptyPrompt({ title: "Сделок пока нет", text: isBlogger ? "Проверьте новые приглашения от брендов." : "Создайте кампанию и пригласите блогера.", href: isBlogger ? "#/invitations" : "#/campaigns", action: isBlogger ? "Приглашения" : "Создать" })
            }
          </div>
        </section>

        <section class="mobile-section">
          <div class="section-title">
            <h2>Последние сообщения</h2>
            <a href="#/chat">Чаты</a>
          </div>
          <div class="home-message-list">${
            recentThreads.length
              ? recentThreads.map(miniMessage).join("")
              : emptyPrompt({ title: "Сообщений пока нет", text: "Когда появится сделка, переписка будет здесь.", href: "#/chat", action: "Открыть" })
          }</div>
        </section>

        <section class="mobile-section ai-day-advice"><div class="section-title"><h2>Помощник</h2><a href="#/ai">Открыть</a></div>${aiSuggestionCard({title:isBlogger ? "Ваша подача. Понятный план." : "Хорошая реклама начинается с брифа",text:isBlogger ? "Сценарий, согласование и публикация — разберем следующий шаг." : "Соберите задачу для автора, сценарий и требования к интеграции.",href:"#/ai",action:isBlogger ? "Подготовить интеграцию" : "Подготовить бриф"})}</section>
      </section>
    `;
  },
  mount({ router }) {
    document.querySelector("[data-open-campaign]")?.addEventListener("click", () => {
      window.sessionStorage.setItem("vbloge.openCampaignCreate", "1");
    });
    document.querySelectorAll("[data-role-switch]").forEach((button) => {
      button.addEventListener("click", () => {
        const role = button.dataset.roleSwitch;
        setRole(role);
        showRoleToast(role === "blogger" ? "Блогер" : "Закупщик");
        router.replace("/home");
      });
    });
  },
};
