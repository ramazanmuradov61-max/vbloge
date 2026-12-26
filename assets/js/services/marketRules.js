import { placementPolicy } from "./placementPolicy.js";

export const audienceBands = [
  ["Нано", 0, 9999], ["Микро", 10000, 99999], ["Средние", 100000, 499999],
  ["Крупные", 500000, 999999], ["Миллионники", 1000000, Infinity],
];
export const audienceSize = value => {
  const raw = String(value || "").replace(",", ".");
  return (Number.parseFloat(raw.replace(/\s/g,"")) || 0) * (/млн/i.test(raw) ? 1e6 : /тыс/i.test(raw) ? 1e3 : 1);
};
export const channelsOf = campaign => placementPolicy.platforms({ channels: String(campaign.platform || "").split(",").map(x => x.trim()).filter(Boolean) });
export const capacity = (campaign, deals) => {
  const linked = deals.filter(deal => deal.campaignId === campaign.id);
  const committed = linked.reduce((total, deal) => total + Number(deal.amount || 0), 0);
  return { remaining: Math.max(0, campaign.targetBloggerCount - linked.length), budgetLeft: Number(campaign.budget) - committed, committed };
};
export const activeApplication = item => ["submitted", "reviewing"].includes(item.status);
export const today = () => new Date().toISOString().slice(0, 10);
export function bookable(campaign, deals) {
  if (campaign.visibility !== "open" || campaign.recruitmentStatus !== "published" || campaign.deadline < today()) return false;
  const slots = capacity(campaign, deals);
  return slots.remaining > 0 && slots.budgetLeft > 0;
}
export function eligible(campaign, blogger) {
  if (!blogger) return false;
  const count = audienceSize(blogger.audience);
  const region = (blogger.region || "") + " " + (blogger.city || "");
  return count >= campaign.minAudience && count <= campaign.maxAudience
    && (!campaign.geography || region.toLowerCase().includes(campaign.geography.toLowerCase()))
    && (!campaign.verifiedOnly || blogger.verified === true)
    && channelsOf(campaign).some(channel => placementPolicy.platforms(blogger).includes(channel));
}
export function marketFields(input) {
  if (input.visibility !== "open") return { visibility:"invite" };
  const terms = {
    visibility:"open", recruitmentStatus:input.recruitmentStatus || "draft",
    targetBloggerCount:Number(input.targetBloggerCount), maxPricePerBlogger:Number(input.maxPricePerBlogger),
    minAudience:Number(input.minAudience || 0), maxAudience:Number(input.maxAudience || 100000000),
    geography:String(input.geography || "").trim(), format:String(input.format || "").trim(),
    niche:String(input.niche || "").trim(), verifiedOnly:input.verifiedOnly === "yes" || input.verifiedOnly === true,
  };
  if (!Number.isSafeInteger(terms.targetBloggerCount) || terms.targetBloggerCount < 1 || terms.targetBloggerCount > 1000
    || !Number.isSafeInteger(terms.maxPricePerBlogger) || terms.maxPricePerBlogger < 1
    || terms.maxPricePerBlogger > Number(input.budget) || !Number.isSafeInteger(Number(input.budget))
    || !Number.isSafeInteger(terms.minAudience) || !Number.isSafeInteger(terms.maxAudience)
    || terms.minAudience < 0 || terms.minAudience > terms.maxAudience)
    throw new Error("Проверьте бюджет, число мест, цену за автора и диапазон аудитории.");
  if (!terms.format || !channelsOf(input).length || !placementPolicy.allowed(input.platform) || !/^\d{4}-\d{2}-\d{2}$/.test(input.deadline || ""))
    throw new Error("Укажите формат, разрешенные площадки и срок кампании.");
  return terms;
}
