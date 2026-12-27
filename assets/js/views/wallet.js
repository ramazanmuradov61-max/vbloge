import { ledger, changeBalance } from "../services/ledger.js";
import { escapeHtml as e, money, pageHeader } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { getCampaign, getDeal } from "../store.js";
import { campaignThumbnail } from "../components/premium.js";

const dateLabel = at => at ? new Date(at).toLocaleDateString("ru-RU",{day:"numeric",month:"short"}) : "При запуске демо";
function transactionCard(t,index) {
  const deal = getDeal(t.dealId);
  const media = deal ? campaignThumbnail({campaign:getCampaign(deal.campaignId),className:"ledger-cover"})
    : `<span class="ledger-icon">${icon("wallet")}</span>`;
  const attrs = deal ? `href="#/deals/${e(deal.id)}"` : `type="button" data-wallet-operation="${index}"`;
  const tag = deal ? "a" : "button";
  return `<${tag} class="ledger-row" ${attrs}>
    ${media}<span><strong>${e(t.title)}</strong><small>${e(dateLabel(t.at))}</small></span>
    <span><strong>${t.amount>0?"+":""}${money(t.amount)}</strong><small>${e(t.status)}</small></span>
  </${tag}>`;
}
export const walletView = {
  title:"Кошелёк",
  render() {
    const {buyer,balance,pending,reserved,paid,transactions,initial}=ledger();
    const label=buyer?"Пополнить":"Вывести";
    const total = pending+reserved+paid;
    const summary = [["В резерве",reserved],["К оплате",pending],["Выплачено",paid]];
    return `<section class="page finance-center">
      ${pageHeader({title:"Кошелёк",lead:"Демо-операции. Реальные деньги не переводятся."})}
      <section class="wallet-hero finance-overview">
        <div><span>Доступно</span><strong class="wallet-balance">${money(balance)}</strong></div>
        <div class="finance-overview-meta">
          <span><small>В резерве</small><strong>${money(reserved)}</strong></span>
          <span><small>${buyer?"К оплате":"Ждём резерв"}</small><strong>${money(pending)}</strong></span>
        </div>
        ${buyer || balance>0 ? `<button type="button" class="btn" data-change-balance>${icon(buyer?"plus":"arrow")}${label}</button>` : '<p class="meta">Вывод доступен после завершения сделки.</p>'}
      </section>
      ${buyer?"":'<p class="meta">Суммы указаны за вычетом комиссии сервиса 7%.</p>'}
      <details class="product-disclosure"><summary>Распределение средств по сделкам ${icon("chevron")}</summary>
        <div class="disclosure-content bar-chart">${summary.map(([text,value])=>`<div class="bar-row"><span>${text}</span><div class="bar-track"><i style="width:${total?100*value/total:0}%"></i></div><strong>${money(value)}</strong></div>`).join("")}</div>
      </details>
      <section class="ledger-list"><h2>Операции</h2>
        ${transactions.map(transactionCard).join("")}
        ${buyer ? transactionCard({title:"Стартовый баланс",amount:initial,status:"Демо"},transactions.length) : ""}
        ${!buyer && !transactions.length?'<p class="meta">Здесь появятся резервы и выплаты за размещения.</p>':""}
      </section>
      <dialog id="balance-sheet"><form class="form"><h2>${label} · демо</h2>
        <label class="field">Сумма, ₽<input type="number" name="amount" inputmode="numeric" min="1" max="${buyer?100000000:balance}" required></label>
        <p data-balance-message role="status">Изменится только баланс в этом браузере.</p>
        <button class="btn" type="submit">${label}</button><button type="button" class="btn secondary" data-dismiss>Отмена</button>
      </form></dialog>
      <dialog id="operation-dialog"><h2></h2><p></p><form method="dialog"><button class="btn">Закрыть</button></form></dialog>
    </section>`;
  },
  mount({router}) {
    const dialog=document.querySelector("#balance-sheet");
    document.querySelector("[data-change-balance]")?.addEventListener("click",()=>dialog.showModal());
    dialog.querySelector("[data-dismiss]").onclick=()=>dialog.close();
    dialog.querySelector("form").onsubmit=event=>{
      event.preventDefault();
      try {
        changeBalance(Number(event.target.elements.amount.value));
        dialog.close();
        router.replace("/wallet");
      } catch(error) {dialog.querySelector("[role=status]").textContent=error.message;}
    };
    document.querySelectorAll("[data-wallet-operation]").forEach(button=>button.onclick=()=>{
      const details=document.querySelector("#operation-dialog");
      details.querySelector("h2").textContent=button.querySelector("strong").textContent;
      details.querySelector("p").textContent=button.lastElementChild.querySelector("strong").textContent+" · Демонстрационная операция без перевода денег.";
      details.showModal();
    });
  },
};
