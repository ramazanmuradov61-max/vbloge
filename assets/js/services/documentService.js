import { getDeal, getState } from "../store.js";
import { formatDate, money } from "../components/ui.js";

// Built-in documents follow the deal. Opening a preview never changes a payment or approval.
export const documentService = {
  list(dealId) {
    const deal = getDeal(dealId);
    if (!deal) return [];
    const stage = Number(deal.stageIndex);
    const report = getState().dealReports?.[deal.id];
    const records = [
      ["brief", "Техническое задание", "Условия размещения"],
      ["contract", "Договор", stage >= 2 ? "Условия подтверждены" : "Проект"],
      ["invoice", "Счёт", stage >= 2 ? "Средства внесены" : "К оплате"],
      ["act", "Акт", stage >= 6 ? "Готов" : "После завершения"],
      ["receipt", "Чек", stage >= 6 ? "Выплачено" : "После выплаты"],
      ["report", "Отчёт", report?.reviewStatus || (deal.report ? "Получен" : "Не отправлен")],
    ].map(([kind,type,status]) => ({id:`${deal.id}-${kind}`,kind,type,status}));
    const custom = getState().dealDocuments?.[deal.id] || [];
    return [...records, ...custom.filter(item=>!records.some(r=>r.id===item.id))];
  },

  preview(record, {deal,report,escrow}) {
    const campaign = deal.campaign;
    const brief = deal.terms?.brief || campaign.requirements || deal.deliverable || campaign.goal;
    const result = [
      report.publicationUrl,
      ...[["Охват",report.reach],["Просмотры",report.views],["Клики",report.clicks],["ER",report.er]].filter(([,v])=>v).map(pair=>pair.join(" · ")),
      report.comment,
    ].filter(Boolean).join("\n");
    const payment = `Комиссия · ${money(escrow.serviceFee)}\nВ резерве · ${money(escrow.frozen)}\nК выплате · ${money(escrow.availablePayout)}`;
    const copy = {
      brief, contract:brief, invoice:payment, receipt:payment,
      act:deal.stageIndex>=6 ? "Рекламодатель принял работу.\n"+result : "Акт будет доступен после завершения сделки.",
      report:result || "Автор ещё не отправил отчёт.",
    };
    return [
      record.type+" · "+record.status, campaign.title,
      "Бренд · "+campaign.brand, "Автор · "+(deal.blogger.displayName || deal.blogger.name),
      "Стоимость · "+money(deal.amount), "Срок · "+formatDate(deal.due || campaign.deadline),
      "Формат · "+(deal.terms?.format || campaign.platform || "По согласованию"),
      "", copy[record.kind] || record.comment || "", "",
      "vbloge · Демонстрационный документ без юридической силы. Платежи не проводятся.",
    ].join("\n");
  },
};
