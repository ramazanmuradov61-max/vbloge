import { deadlineService } from "./deadlineService.js";
import { recommendationService } from "./recommendationService.js";
import { riskService } from "./riskService.js";
import { draftKey } from "./conversationService.js";
import { actorKey, demoCreatorId, getCampaign, getChat, getState, saveAiGeneratedMessage, saveAiPlan, setState } from "../store.js";

const formatReach = (value) =>
  new Intl.NumberFormat("ru-RU", {
    notation: value >= 1000000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);

const forecastForCampaign = (campaign) => {
  const budget = Number(campaign?.budget || 0);
  const progress = Number(campaign?.progress || 0);
  return {
    campaignId: campaign.id,
    reach: formatReach(Math.round(budget * 2.8)),
    cpa: `${Math.max(70, Math.round(240 - progress * 1.2))} ₽`,
    successProbability: `${Math.min(94, 62 + Math.round(progress / 3))}%`,
    expectedResult: progress > 65 ? "Выше плана по охвату" : "Подберите ещё несколько авторов",
  };
};

const buildPlan = (campaign) => {
  const recommended = recommendationService.bloggersForCampaign(campaign.id, 3);
  const risks = riskService.list({ campaignId: campaign.id, limit: 3 });
  return {
    goal: campaign.goal || campaign.description || "Запустить рекламную кампанию и довести сделки до отчета.",
    recommendedBloggers: recommended.map((item) => item.bloggerId),
    recommendedBudget: Math.round(Number(campaign.budget || 0) * 0.92),
    format: campaign.platform?.includes("Shorts") ? "Shorts и пост в Telegram" : campaign.platform || "Нативная интеграция",
    deadlines: deadlineService.list({ campaignId: campaign.id, limit: 3 }).map((item) => item.date),
    risks: risks.map((item) => item.title),
    nextBestStep: recommended[0] ? `Пригласить ${recommended[0].blogger.name} и закрепить KPI в ТЗ.` : "Создать первую сделку и чат.",
  };
};

const messageTemplates = {
  reminder: ({campaign,blogger}) => `${blogger}, добрый день! Как продвигается съёмка для «${campaign.title}»? Когда сможем посмотреть первый вариант?`,
  invite: ({campaign,blogger}) => `${blogger}, здравствуйте! Хотим обсудить ещё одну интеграцию для «${campaign.title}». Подскажите, пожалуйста, ближайшие свободные даты.`,
  brief: ({campaign,blogger}) => `${blogger}, давайте сверим задание для «${campaign.title}». Какие кадры планируете снять и чем закончите публикацию?`,
  report: ({campaign,blogger}) => `${blogger}, пришлите, пожалуйста, ссылку на публикацию «${campaign.title}» и скриншот статистики с охватом и переходами.`,
  complete: ({campaign,blogger}) => `${blogger}, спасибо за работу над «${campaign.title}»! Будем рады обсудить следующее размещение.`,
  clarify: ({campaign}) => `Добрый день! Уточню детали съёмки для «${campaign.title}». Что важно показать в первом кадре? Есть ли обязательная формулировка для финала?`,
  idea: ({campaign}) => `Предлагаю начать ролик для «${campaign.title}» с короткой истории из жизни и показать продукт в действии. Прислать раскадровку до съёмки?`,
  check: ({campaign}) => `Готов первый вариант для «${campaign.title}». Посмотрите, пожалуйста, и пришлите замечания одним сообщением с таймкодами.`,
};
function accessible(chat,campaignId) {
  return chat && chat.campaignId===campaignId && (getState().currentRole!=="blogger" || chat.bloggerId===demoCreatorId);
}

export const aiCampaignService = {
  overview() {
    const state = getState();
    return state.campaigns.map((campaign) => {
      const risks = riskService.list({ campaignId: campaign.id, limit: 3 });
      const deadlines = deadlineService.list({ campaignId: campaign.id, limit: 3 });
      const actions = recommendationService.actionsForCampaign(campaign.id).slice(0, 4);
      const plan = state.aiPlans?.[campaign.id] || buildPlan(campaign);
      const forecast = state.campaignForecasts?.[campaign.id] || forecastForCampaign(campaign);
      return {
        campaign,
        status: campaign.status,
        attention: risks[0]?.title || "Контроль дедлайнов",
        recommendedAction: actions[0],
        forecast,
        risks,
        deadlines,
        actions,
        plan,
      };
    });
  },

  sync() {
    const campaigns = getState().campaigns;
    const aiPlans = {};
    const campaignForecasts = {};
    const aiRecommendations = [];
    const aiRisks = riskService.list({ limit: 12 });

    campaigns.forEach((campaign) => {
      aiPlans[campaign.id] = buildPlan(campaign);
      campaignForecasts[campaign.id] = forecastForCampaign(campaign);
      aiRecommendations.push(...recommendationService.bloggersForCampaign(campaign.id, 3));
    });

    setState({ aiPlans, aiRecommendations, aiRisks, campaignForecasts });
    return { aiPlans, aiRecommendations, aiRisks, campaignForecasts };
  },

  getPlan(campaignId) {
    const campaign = getCampaign(campaignId);
    if (!campaign) return null;
    const plan = getState().aiPlans?.[campaignId] || buildPlan(campaign);
    if (!getState().aiPlans?.[campaignId]) saveAiPlan(campaignId, plan);
    return plan;
  },

  improveBrief(campaignId) {
    const campaign = getCampaign(campaignId);
    if (!campaign) return null;
    return {
      task: campaign.goal || campaign.description,
      meaning: `Показать ценность ${campaign.brand} через реальный пользовательский сценарий, а не прямую рекламную вставку.`,
      scenario: campaign.platform?.includes("Shorts") ? "Короткий ролик: проблема, маршрут/контекст, продукт в действии, результат, CTA." : "Нативный пост: личный опыт, 3 аргумента, визуал, промокод, отчет.",
      cta: "Перейти на посадочную страницу, сохранить промокод и протестировать продукт в течение недели.",
      restrictions: "Без запрещенных обещаний, без сравнения с конкурентами, маркировка рекламы обязательна.",
      kpi: "Охват, просмотры, CTR, сохранения, переходы по промокоду, стоимость целевого действия.",
      deadline: campaign.deadline || "Уточнить дедлайн перед стартом.",
      report: "Ссылка на публикацию, скрин статистики, охват, просмотры, реакции, переходы, вывод блогера.",
    };
  },

  generateMessage({ type, campaignId, chatId }) {
    const state = getState();
    const campaign = getCampaign(campaignId);
    const chat = getChat(chatId);
    if (!campaign || !accessible(chat,campaignId) || !Object.hasOwn(messageTemplates,type)) return null;
    const person = state.bloggers.find(item=>item.id===chat.bloggerId);
    const blogger = (person?.displayName || person?.name || "Коллега").split(" ")[0];
    const text = messageTemplates[type]({ campaign,blogger });
    return saveAiGeneratedMessage({
      actor:actorKey(),type,
      campaignId: campaign?.id,
      chatId: chat?.id,
      text,
    });
  },

  insertMessageToChat(messageId) {
    const message = getState().aiGeneratedMessages.find((item) => item.id === messageId);
    if (!message?.chatId || (message.actor || "buyer")!==actorKey() || !accessible(getChat(message.chatId),message.campaignId)) return null;
    const key=draftKey(message.chatId);
    const existing=localStorage.getItem(key) || "";
    const draft=existing.endsWith(message.text) ? existing : [existing,message.text].filter(Boolean).join("\n");
    if (draft.length>4000) throw new Error("Сначала сократите черновик в чате.");
    localStorage.setItem(key,draft);
    return message;
  },
};
