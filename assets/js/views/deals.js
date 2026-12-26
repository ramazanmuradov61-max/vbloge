import { demoCreatorId, enrichDeal, getState } from "../store.js";
import { dealCard } from "../components/product.js";
import { escapeHtml, money, pageHeader, smartEmptyState, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { campaignThumbnail, profileAvatar } from "../components/premium.js";

export const dealsView = {
  title: "Сделки",
  render() {
    const state = getState();
    const deals = state.deals
      .filter((deal) => state.currentRole !== "blogger" || deal.bloggerId === demoCreatorId)
      .map(enrichDeal);

    return `
      <section class="page deals-mobile-list">
        ${pageHeader({
          title: "Сделки",
          lead: `В работе · ${deals.filter(d=>d.stageIndex<6).length}  /  Завершено · ${deals.filter(d=>d.stageIndex>=6).length}`,
          actions: `<a class="icon-button" href="#/invitations" aria-label="Приглашения">${icon("invitations", { size: 19 })}</a>`,
        })}
        <label class="mobile-inline-search">${icon("search")}<input type="search" data-deal-query placeholder="Кампания, бренд или автор" aria-label="Найти сделку"></label>
        <div class="niche-rail deal-filters">${[["all","Все"],["action","Мой ход"],["waiting","В ожидании"],["done","Завершены"]].map(([key,title])=>`<button type="button" data-deal-filter="${key}" aria-pressed="${key==="all"}">${title}</button>`).join("")}</div>
        <p hidden data-deal-empty class="empty">Сделок с такими условиями нет. Попробуйте другой фильтр.</p>
        <div class="stack-list">
          ${
            deals.length
              ? deals.map(dealCard).join("")
              : smartEmptyState({
                  title: "Сделок пока нет",
                  text: "Создайте кампанию и пригласите блогера. После принятия здесь появится сделка.",
                  action: { href: "#/campaigns", label: "Создать кампанию" },
                })
          }
        </div>
      </section>
    `;
  },
  mount() {
    const input = document.querySelector("[data-deal-query]");
    const buttons = [...document.querySelectorAll("[data-deal-filter]")];
    const cards = [...document.querySelectorAll("[data-deal-row]")];
    let filter = "all";
    const apply = () => {
      for (const card of cards) {
        card.hidden = (filter!=="all" && card.dataset.dealState!==filter)
          || !card.dataset.dealSearch.includes(input.value.trim().toLowerCase());
      }
      document.querySelector("[data-deal-empty]").hidden = !cards.length || cards.some(c=>!c.hidden);
      for (const button of buttons) button.setAttribute("aria-pressed",String(button.dataset.dealFilter===filter));
    };
    input.addEventListener("input",apply);
    buttons.forEach(button=>button.addEventListener("click",()=>{filter=button.dataset.dealFilter;apply();}));
  },
};
