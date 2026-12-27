import { actorKey, getCampaign, getState, setState } from "../store.js";
import { wallet } from "../data.js";

export function ledger() {
  const state = getState();
  const key = actorKey();
  const buyer = key==="buyer";
  const entries = (state.balanceOperations || []).filter(t=>t.actor===key);
  const transactions = [...entries];
  const legacyFunding = state.deals
    .filter(d=>d.stageIndex>=2 && !/^deal-\d{10}/.test(d.id))
    .reduce((sum,d)=>sum+Number(d.amount),wallet.balance);
  const initial = buyer ? (state.openingBalance ?? legacyFunding) : 0;
  let balance = entries.reduce((sum,t)=>sum+t.amount,initial);
  let reserved = 0, pending = 0, paid = 0;
  for (const deal of state.deals) {
    if (!buyer && deal.bloggerId!==key) continue;
    const gross = Number(deal.amount);
    const net = buyer ? gross : gross-Math.round(gross*.07);
    if (deal.stageIndex<2) {pending+=net;continue;}
    const complete = deal.stageIndex>=6;
    if (complete) paid+=net;
    else reserved+=net;
    if (buyer) balance-=gross;
    else if (complete) balance+=net;
    const record = state.escrowStates?.[deal.id];
    transactions.push({
      dealId:deal.id, title:getCampaign(deal.campaignId)?.title || "Размещение",
      at:record?.updatedAt || deal.createdAt || "",
      amount:buyer?-gross:net, status:complete?"Выплачено":"В резерве",
    });
  }
  transactions.sort((a,b)=>b.at.localeCompare(a.at));
  return {balance,reserved,pending,paid,buyer,transactions,initial};
}

export function changeBalance(amount) {
  const {buyer,balance} = ledger();
  if (!Number.isSafeInteger(amount) || amount<=0 || amount>100000000) throw new Error("Укажите сумму от 1 до 100 000 000 ₽.");
  if (!buyer && amount>balance) throw new Error("Сумма превышает доступный баланс.");
  const operation = {actor:actorKey(),amount:buyer?amount:-amount,at:new Date().toISOString(),
    title:buyer?"Пополнение баланса":"Вывод средств",status:"Демо"};
  setState({balanceOperations:[operation,...(getState().balanceOperations || [])]});
}
