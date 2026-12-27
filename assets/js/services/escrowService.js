import { ledger } from "./ledger.js";
import { permissionService } from "./permissionService.js";
import { activityService } from "./activityService.js";
import { dealStateMachineService } from "./dealStateMachineService.js";
import { notificationEngine } from "./notificationEngine.js";
import { getDeal, getState, setState } from "../store.js";

const defaultEscrow = (deal) => {
  const amount = Number(deal?.amount || 0);
  const fee = Math.round(amount * 0.07);
  return {
    dealId: deal.id,
    amount,
    paymentStatus: deal.stageIndex >= 2 ? "Оплачено" : "Ожидает оплаты",
    serviceFee: fee,
    frozen: deal.stageIndex >= 2 && deal.stageIndex < 6 ? amount : 0,
    availablePayout: deal.stageIndex >= 6 ? Math.max(0, amount - fee) : 0,
    revisionsRequested: 0,
    updatedAt: new Date().toISOString(),
  };
};

const saveEscrow = (dealId, escrow) => {
  const state = getState();
  setState({
    escrowStates: {
      ...(state.escrowStates || {}),
      [dealId]: {
        ...escrow,
        updatedAt: new Date().toISOString(),
      },
    },
  });
  return getState().escrowStates[dealId];
};

export const escrowService = {
  get(dealId) {
    const deal = getDeal(dealId);
    if (!deal) return null;
    return getState().escrowStates?.[deal.id] || defaultEscrow(deal);
  },

  pay(dealId) {
    if (getState().currentRole!=="buyer") throw new Error("Оплату подтверждает рекламодатель.");
    if (this.get(dealId)?.paymentStatus==="Оплачено") return this.get(dealId);
    if (!permissionService.canPay(getDeal(dealId))) throw new Error("Оплата недоступна на этом этапе.");
    const deal = getDeal(dealId);
    const funds = ledger();
    if (funds.balance < Number(deal.amount)) throw new Error("Пополните демо-баланс в кошельке.");
    const current = this.get(dealId);
    if (getState().openingBalance == null) setState({openingBalance:funds.initial});
    const next = saveEscrow(deal.id, {
      ...current,
      paymentStatus: "Оплачено",
      frozen: Number(deal.amount || 0),
      availablePayout: 0,
    });
    dealStateMachineService.transition(deal.id, "Escrow");
    activityService.add(deal.id, { actor: "Закупщик", action: "Зарезервировал оплату", stage: "escrow", meta: "Средства заморожены до проверки отчета." });
    notificationEngine.escrowPaid(deal);
    return next;
  },

  confirm(dealId) {
    if (!permissionService.canManageEscrow(getDeal(dealId))) throw new Error("Сначала примите результат.");
    const current = this.get(dealId);
    const next = saveEscrow(dealId, {
      ...current,
      paymentStatus: "Выполнение подтверждено",
    });
    activityService.add(dealId, { actor: "Закупщик", action: "Подтвердил выполнение", stage: "проверка" });
    return next;
  },

  requestRevisions(dealId) {
    if (!permissionService.canRequestChanges(getDeal(dealId))) throw new Error("Правки недоступны.");
    const current = this.get(dealId);
    const next = saveEscrow(dealId, {
      ...current,
      paymentStatus: "Запрошены правки",
      revisionsRequested: Number(current.revisionsRequested || 0) + 1,
    });
    dealStateMachineService.markRevisionRequested(dealId);
    activityService.add(dealId, { actor: "Закупщик", action: "Запросил правки", stage: "проверка", meta: "AI советует зафиксировать список правок в чате." });
    notificationEngine.revisionRequested(getDeal(dealId));
    return next;
  },

  release(dealId) {
    if (getState().currentRole!=="buyer") throw new Error("Выплату подтверждает рекламодатель.");
    if (this.get(dealId)?.paymentStatus==="Выплачено блогеру") return this.get(dealId);
    if (!permissionService.canManageEscrow(getDeal(dealId))) throw new Error("Сначала примите результат.");
    const current = this.get(dealId);
    const next = saveEscrow(dealId, {
      ...current,
      paymentStatus: "Выплачено блогеру",
      frozen: 0,
      availablePayout: Math.max(0, Number(current.amount || 0) - Number(current.serviceFee || 0)),
    });
    dealStateMachineService.transition(dealId, "Completed");
    activityService.add(dealId, { actor: "Закупщик", action: "Выплатил блогеру", stage: "завершение" });
    notificationEngine.completed(getDeal(dealId));
    return next;
  },
};
