import { analyticsService } from "../services/analyticsService.js";
import { preferences } from "../services/preferences.js";
import { escapeHtml as e, money, pageHeader, progressBar } from "../components/ui.js";
import { campaignThumbnail } from "../components/premium.js";
import { icon } from "../components/icons.js";

const compact = new Intl.NumberFormat("ru-RU",{notation:"compact",maximumFractionDigits:1});
const format = n => Number(n).toLocaleString("ru-RU");

function reportRows(reports,metric) {
  const sorted=[...reports].sort((a,b)=>b[metric]-a[metric]);
  const largest=sorted[0]?.[metric] || 1;
  return sorted.map(item=>`<a class="report-result" href="#/deals/${e(item.deal.id)}">
    ${campaignThumbnail({campaign:item.campaign,className:"ledger-cover"})}
    <span><strong>${e(item.campaign?.title || "Размещение")}</strong>${progressBar(100*item[metric]/largest)}</span>
    <strong>${format(item[metric])}</strong>
  </a>`).join("");
}

export const statsView = {
  title:"Аналитика",
  render() {
    const stats=analyticsService.getDashboard();
    const top=stats.reports[0];
    const numbers=[["reach","Охват"],["views","Просмотры"],["clicks","Клики"]];
    const summary=[
      ["В работе",stats.activeDeals],["Завершено",stats.successfulDeals],
      ["Общий бюджет",money(stats.totalBudget)],["Средняя сумма",money(stats.averageBudget)],
      ["Средний рейтинг",stats.averageRating || "—"],["Принято приглашений",stats.invitationConversion+"%"],
    ];
    return `<section class="page analytics-page">
      ${pageHeader({title:"Результаты",lead:"Демо · по отчётам авторов"})}
      ${preferences().notifications?.[2]?`<a class="compact-card" href="#/calendar"><span><strong>Ближайшие 7 дней</strong><small>Публикации по сделкам · ${stats.upcoming}</small></span>${icon("calendar")}</a>`:""}
      ${top?`<section class="analytics-overview">
        ${numbers.map(([key,title])=>`<button data-report-metric="${key}" aria-pressed="${key==="reach"}"><span>${title}</span><strong>${compact.format(stats[key])}</strong></button>`).join("")}
      </section>
      <section class="analytics-ai-summary">
        ${campaignThumbnail({campaign:top.campaign,className:"analysis-photo",loading:"eager"})}
        <div><small>${top.reach?"Самый большой охват":"Последний отчёт"}</small><strong>${e(top.campaign?.title || "Размещение")}</strong>
        <p>${top.reach?`${format(top.reach)} из ${format(stats.reach)} контактов по всем размещениям`:"Автор не указал охват"}</p></div>
        <a class="icon-button" href="#/deals/${e(top.deal.id)}" aria-label="Открыть сделку">${icon("arrow")}</a>
      </section>
      <section class="product-section">
        <div class="section-title"><h2>Размещения</h2><span class="meta" data-report-label>Охват</span></div>
        <div data-report-rows>${reportRows(stats.reports,"reach")}</div>
        <p class="meta">Сумма по отчётам. Аудитории могут пересекаться.</p>
      </section>`:`<a class="compact-card" href="#/deals"><span><strong>Пока нет отчётов</strong><small>После публикации добавьте показатели в сделке.</small></span>${icon("arrow")}</a>`}
      <section class="product-section">
        <div class="section-title"><h2>Сделки</h2><a href="#/deals">Все</a></div>
        <div class="analytics-metrics-grid">${summary.map(([key,value])=>`<div><span>${e(key)}</span><strong>${e(value)}</strong></div>`).join("")}</div>
      </section></section>`;
  },
  mount() {
    const controls=document.querySelectorAll("[data-report-metric]");
    controls.forEach(button=>button.onclick=()=>{
      controls.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
      document.querySelector("[data-report-label]").textContent=button.querySelector("span").textContent;
      document.querySelector("[data-report-rows]").innerHTML=reportRows(analyticsService.getDashboard().reports,button.dataset.reportMetric);
    });
  },
};
