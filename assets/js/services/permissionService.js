import { demoCreatorId, getState } from "../store.js";

const role = () => getState().currentRole || "buyer";
const isBuyer = () => role() === "buyer";
const isBlogger = () => role() === "blogger";
const ownsBloggerDeal = (deal) => isBlogger() && (!deal || deal.bloggerId === demoCreatorId);

export const permissionService = {
  role,
  isBuyer,
  isBlogger,
  label() {
    return isBlogger() ? "Блогер" : "Закупщик";
  },
  canCreateCampaign() {
    return isBuyer();
  },
  canInvite() {
    return isBuyer();
  },
  canPay(deal) {
    return isBuyer() && Number(deal?.stageIndex) === 1;
  },
  canManageEscrow(deal) {
    return isBuyer() && Number(deal?.stageIndex) === 5;
  },
  canApprove(deal) {
    return isBuyer() && Number(deal?.stageIndex) === 4 && !/правк/i.test(deal?.status || "");
  },
  canRequestChanges(deal) {
    return isBuyer() && Number(deal?.stageIndex) === 4 && !/правк/i.test(deal?.status || "");
  },
  canCompleteDeal(deal) {
    return isBuyer() && Number(deal?.stageIndex ?? 0) >= 5;
  },
  canLeaveReview(deal) {
    return Boolean(deal) && Number(deal?.stageIndex) >= 6 && (isBuyer() || ownsBloggerDeal(deal)) && !getState().reviews.some(r=>r.dealId===deal.id && r.fromRole===role());
  },
  canViewCompanyFinance() {
    return isBuyer();
  },
  canAcceptInvitation() {
    return isBlogger();
  },
  canDeclineInvitation() {
    return isBlogger();
  },
  canUploadMaterials(deal) {
    return ownsBloggerDeal(deal) && [2,3].includes(Number(deal?.stageIndex));
  },
  canUploadReport(deal) {
    return ownsBloggerDeal(deal) && (Number(deal?.stageIndex) === 3 || (Number(deal?.stageIndex) === 4 && /правк/i.test(deal?.status || "")));
  },
  canEditProfile() {
    return isBlogger();
  },
  canWithdraw(deal) {
    return ownsBloggerDeal(deal) && Number(deal?.stageIndex ?? 0) >= 6;
  },
  canReplyChat(deal) {
    return isBuyer() || ownsBloggerDeal(deal);
  },
  disabledAttr(can) {
    return can ? "" : "disabled aria-disabled=\"true\"";
  },
};
