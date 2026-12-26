import { demoCreatorId, getDeal, getState, setState, submitReport } from "../store.js";
import { permissionService } from "./permissionService.js";
import { activityService } from "./activityService.js";
import { dealStateMachineService } from "./dealStateMachineService.js";
import { notificationEngine } from "./notificationEngine.js";

const defaultReport = (deal) => ({
  dealId: deal.id,
  publicationUrl: "",
  reach: "",
  views: "",
  clicks: "",
  er: "",
  comment: deal.report || "",
  reviewStatus: deal.report ? "Отправлен" : "Не отправлен",
  updatedAt: new Date().toISOString(),
});

const saveReport = (dealId, report) => {
  const state = getState();
  setState({
    dealReports: {
      ...(state.dealReports || {}),
      [dealId]: {
        ...report,
        dealId,
        updatedAt: new Date().toISOString(),
      },
    },
  });
  return getState().dealReports[dealId];
};

export const reportService = {
  get(dealId) {
    const deal = getDeal(dealId);
    if (!deal) return null;
    return getState().dealReports?.[deal.id] || defaultReport(deal);
  },

  submit(dealId, payload) {
    const deal=getDeal(dealId), previous=this.get(dealId);
    if (!deal || getState().currentRole!=="blogger" || deal.bloggerId!==demoCreatorId) throw new Error("Результат отправляет автор сделки.");
    const signature=JSON.stringify(payload);
    if (previous?.submissionSignature===signature && previous.reviewStatus==="Отправлен") return previous;
    if (!permissionService.canUploadReport(deal)) throw new Error("Результат нельзя отправить на этом этапе.");
    if (!/^https?:\/\//i.test(payload.publicationUrl || "")) throw new Error("Добавьте ссылку на результат или публикацию.");
    payload={...payload,submissionSignature:signature};
    const report = saveReport(dealId, {
      ...this.get(dealId),
      ...payload,
      reviewStatus: "Отправлен",
    });
    const summary = `${payload.publicationUrl || "Публикация"} · охват ${payload.reach || "не указан"} · просмотры ${payload.views || "не указаны"} · клики ${payload.clicks || "не указаны"} · ER ${payload.er || "не указан"}. ${payload.comment || ""}`.trim();
    submitReport(dealId, summary);
    dealStateMachineService.markReportSubmitted(dealId);
    activityService.add(dealId, { actor: "Блогер", action: "Отправил отчет", stage: "отчет", meta: report.publicationUrl });
    notificationEngine.reportSubmitted(getDeal(dealId));
    return report;
  },

  approve(dealId) {
    if (!permissionService.canApprove(getDeal(dealId))) throw new Error("Приемка недоступна на этом этапе или для этой роли.");
    const report = saveReport(dealId, {
      ...this.get(dealId),
      reviewStatus: "Подтвержден",
    });
    dealStateMachineService.transition(dealId, "Approved");
    activityService.add(dealId, { actor: "Закупщик", action: "Подтвердил отчет", stage: "проверка" });
    return report;
  },

  requestRevisions(dealId) {
    if (!permissionService.canRequestChanges(getDeal(dealId))) throw new Error("Правки недоступны на этом этапе или для этой роли.");
    const report = saveReport(dealId, {
      ...this.get(dealId),
      reviewStatus: "Нужны правки",
    });
    dealStateMachineService.markRevisionRequested(dealId);
    activityService.add(dealId, { actor: "Закупщик", action: "Запросил правки по отчету", stage: "проверка" });
    notificationEngine.revisionRequested(getDeal(dealId));
    return report;
  },
};
