import { marketFields, capacity, bookable, eligible, activeApplication, channelsOf, today } from "./services/marketRules.js";
import { placementPolicy } from "./services/placementPolicy.js";
import {
  aiHistory,
  bloggers,
  campaigns,
  chatThreads,
  currentUser,
  dealStages,
  deals,
  invitations,
  notifications,
} from "./data.js";

const STORAGE_KEY = "vbloge.store";
const LEGACY_STORAGE_KEY = `v${"blogge"}.store`;
const ROLE_KEY = "vbloge.role";
const LEGACY_ROLE_KEY = `v${"blogge"}.role`;
const STORE_VERSION = 3;

const uid = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;

const teamModels = {
  company: {
    id: "company-nord-social",
    name: "Nord Social",
    plan: "Pro",
    ownerId: "user-buyer-demo",
  },
  employees: [
    { id: "emp-owner", name: "Анна Морозова", email: "anna@vbloge.app", roleId: "owner", status: "active" },
    { id: "emp-manager", name: "Илья Смирнов", email: "ilya@vbloge.app", roleId: "campaign-manager", status: "invited" },
    { id: "emp-finance", name: "Мария Соколова", email: "finance@vbloge.app", roleId: "finance", status: "active" },
  ],
  accessRoles: [
    { id: "owner", title: "Владелец", permissions: ["campaigns:*", "deals:*", "wallet:*", "team:*"] },
    { id: "campaign-manager", title: "Менеджер кампаний", permissions: ["campaigns:write", "deals:write", "chat:write"] },
    { id: "finance", title: "Финансы", permissions: ["wallet:read", "deals:read"] },
  ],
  permissions: [
    { id: "campaigns:write", title: "Управление кампаниями" },
    { id: "deals:write", title: "Управление сделками" },
    { id: "chat:write", title: "Переписка" },
    { id: "wallet:read", title: "Просмотр финансов" },
    { id: "wallet:*", title: "Полный доступ к финансам" },
    { id: "team:*", title: "Управление командой" },
  ],
};

const initialAiCampaignData = {
  aiPlans: {},
  aiRecommendations: [],
  aiRisks: [],
  aiGeneratedMessages: [],
  campaignForecasts: {},
};

const initialDealRoomData = {
  dealRooms: {},
  dealMaterials: {},
  dealReports: {},
  dealDocuments: {},
  dealActivity: {},
  escrowStates: {},
  dealAiSuggestions: {},
};

const initialProductData = {
  reviews: [
    {
      id: "review-nike-mila",
      dealId: "deal-nike-mila",
      campaignId: "nike-air-max",
      fromRole: "buyer",
      toRole: "blogger",
      targetId: "mila-fresh",
      rating: 5,
      comment: "Быстро отвечает, сильный контент и понятный отчет.",
      tags: ["быстро отвечает", "качественный контент", "соблюдает сроки"],
      createdAt: "2026-06-30T16:00:00.000Z",
    },
    {
      id: "review-food-buyer",
      dealId: "deal-summer-food",
      campaignId: "summer-launch",
      fromRole: "blogger",
      toRole: "buyer",
      targetId: "company-nord-social",
      rating: 5,
      comment: "Четкое ТЗ и быстрая приемка отчета.",
      tags: ["четкое ТЗ", "быстрая оплата", "профессионально"],
      createdAt: "2026-06-29T16:00:00.000Z",
    },
  ],
  companies: [
    {
      id: "company-nord-social",
      name: "Nord Social",
      logo: "NS",
      description: "Команда performance и influencer marketing кампаний для брендов lifestyle, sport и tech.",
      rating: 4.9,
      financeStatus: "Баланс активен",
      campaignIds: ["nike-air-max", "summer-launch", "back-to-school", "smart-home"],
    },
  ],
  companyMembers: [
    { id: "member-anna", companyId: "company-nord-social", name: "Анна Морозова", role: "Owner", permissions: ["campaigns:*", "deals:*", "wallet:*"] },
    { id: "member-ilya", companyId: "company-nord-social", name: "Илья Смирнов", role: "Campaign manager", permissions: ["campaigns:write", "deals:write"] },
    { id: "member-finance", companyId: "company-nord-social", name: "Мария Соколова", role: "Finance", permissions: ["wallet:read"] },
  ],
  analyticsCache: {},
  notificationsQueue: [],
};

const createInitialState = () => ({
  version: STORE_VERSION,
  applications: [],
  demoMode: false,
  currentRole: localStorage.getItem(ROLE_KEY) || localStorage.getItem(LEGACY_ROLE_KEY) || null,
  user: currentUser,
  campaigns,
  bloggers,
  invitations,
  deals,
  messages: Object.fromEntries(chatThreads.map((thread) => [thread.id, thread.messages])),
  chatThreads: chatThreads.map(({ messages, ...thread }) => thread),
  notifications,
  aiHistory,
  recentSearches: [],
  favorites: {
    bloggers: [],
    campaigns: [],
  },
  company: teamModels.company,
  employees: teamModels.employees,
  accessRoles: teamModels.accessRoles,
  permissions: teamModels.permissions,
  aiPlans: initialAiCampaignData.aiPlans,
  aiRecommendations: initialAiCampaignData.aiRecommendations,
  aiRisks: initialAiCampaignData.aiRisks,
  aiGeneratedMessages: initialAiCampaignData.aiGeneratedMessages,
  campaignForecasts: initialAiCampaignData.campaignForecasts,
  dealRooms: initialDealRoomData.dealRooms,
  dealMaterials: initialDealRoomData.dealMaterials,
  dealReports: initialDealRoomData.dealReports,
  dealDocuments: initialDealRoomData.dealDocuments,
  dealActivity: initialDealRoomData.dealActivity,
  escrowStates: initialDealRoomData.escrowStates,
  dealAiSuggestions: initialDealRoomData.dealAiSuggestions,
  reviews: initialProductData.reviews,
  companies: initialProductData.companies,
  companyMembers: initialProductData.companyMembers,
  analyticsCache: initialProductData.analyticsCache,
  notificationsQueue: initialProductData.notificationsQueue,
});

const baseState = createInitialState();

const mergeState = (saved = {}) => ({
  ...baseState,
  ...saved,
  version: STORE_VERSION,
  applications: Array.isArray(saved.applications) ? saved.applications : [],
  user: { ...currentUser, ...(saved.user || {}) },
  campaigns: saved.campaigns?.length ? saved.campaigns : campaigns,
  bloggers: saved.bloggers?.length ? saved.bloggers : bloggers,
  invitations: Array.isArray(saved.invitations) ? saved.invitations : invitations,
  deals: saved.deals?.length ? saved.deals : deals,
  messages: { ...baseState.messages, ...(saved.messages || {}) },
  chatThreads: saved.chatThreads?.length ? saved.chatThreads : baseState.chatThreads,
  notifications: Array.isArray(saved.notifications) ? saved.notifications : notifications,
  aiHistory: Array.isArray(saved.aiHistory) ? saved.aiHistory : aiHistory,
  recentSearches: saved.recentSearches || [],
  favorites: {
    bloggers: saved.favorites?.bloggers || [],
    campaigns: saved.favorites?.campaigns || [],
  },
  company: { ...teamModels.company, ...(saved.company || {}) },
  employees: saved.employees?.length ? saved.employees : teamModels.employees,
  accessRoles: saved.accessRoles?.length ? saved.accessRoles : teamModels.accessRoles,
  permissions: saved.permissions?.length ? saved.permissions : teamModels.permissions,
  aiPlans: saved.aiPlans || initialAiCampaignData.aiPlans,
  aiRecommendations: saved.aiRecommendations || initialAiCampaignData.aiRecommendations,
  aiRisks: saved.aiRisks || initialAiCampaignData.aiRisks,
  aiGeneratedMessages: saved.aiGeneratedMessages || initialAiCampaignData.aiGeneratedMessages,
  campaignForecasts: saved.campaignForecasts || initialAiCampaignData.campaignForecasts,
  dealRooms: saved.dealRooms || initialDealRoomData.dealRooms,
  dealMaterials: saved.dealMaterials || initialDealRoomData.dealMaterials,
  dealReports: saved.dealReports || initialDealRoomData.dealReports,
  dealDocuments: saved.dealDocuments || initialDealRoomData.dealDocuments,
  dealActivity: saved.dealActivity || initialDealRoomData.dealActivity,
  escrowStates: saved.escrowStates || initialDealRoomData.escrowStates,
  dealAiSuggestions: saved.dealAiSuggestions || initialDealRoomData.dealAiSuggestions,
  reviews: saved.reviews?.length ? saved.reviews : initialProductData.reviews,
  companies: saved.companies?.length ? saved.companies : initialProductData.companies,
  companyMembers: saved.companyMembers?.length ? saved.companyMembers : initialProductData.companyMembers,
  analyticsCache: saved.analyticsCache || initialProductData.analyticsCache,
  notificationsQueue: saved.notificationsQueue || initialProductData.notificationsQueue,
});

let state = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY) || "null");
    if (!saved) return createInitialState();
    return mergeState(saved);
  } catch {
    return createInitialState();
  }
})();

const selectedCreator = data => data.bloggers.find(b => b.id === data.activeCreatorId)?.id || "mila-fresh";
export let demoCreatorId = selectedCreator(state);

const setFullState = nextState => {
  const next = mergeState(nextState);
  // A failed storage write must not leave the UI ahead of the persisted snapshot.
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  state = next;
  demoCreatorId = selectedCreator(state);
  localStorage.removeItem(LEGACY_STORAGE_KEY);
  if (state.currentRole) {
    localStorage.setItem(ROLE_KEY, state.currentRole);
    localStorage.removeItem(LEGACY_ROLE_KEY);
  }
  return state;
};

const addNotificationToState = (nextState, notification) => ({
  ...nextState,
  notifications: [
    {
      id: uid("notice"),
      unread: true,
      createdAt: new Date().toISOString(),
      ...notification,
    },
    ...nextState.notifications,
  ],
});

export const getState = () => state;

export const setState = (patch) => setFullState({ ...state, ...patch });

export const startDemo = () => setState({ demoMode: true, user: currentUser });

export const setRole = (role, creatorId = demoCreatorId) => {
  if (!["buyer","blogger"].includes(role)) throw new Error("Выберите роль.");
  const creator = state.bloggers.find(b => b.id === creatorId);
  if (role === "blogger" && (!creator || (creatorId !== demoCreatorId && !state.demoMode))) {
    throw new Error("Выберите доступный демо-профиль.");
  }
  const isCreator = role === "blogger";
  const favoritesByActor = {...state.favoritesByActor, [actorKey()]:state.favorites};
  const name = isCreator ? creator.displayName || creator.name : "Анна Морозова";
  return setState({
    currentRole: role,
    favoritesByActor,
    favorites: favoritesByActor[isCreator ? creatorId : "buyer"] || {bloggers:[],campaigns:[]},
    activeCreatorId: isCreator ? creatorId : demoCreatorId,
    user: {
      ...state.user, name,
      role: isCreator ? "Блогер" : "Закупщик",
      company: isCreator ? name : state.company.name,
      email: isCreator ? (creator.email || "creator@vbloge.app") : "anna@vbloge.app",
    },
  });
};

export const createCampaign = (payload) => {
  if ((state.currentRole || "buyer") !== "buyer") throw new Error("Кампанию создает закупщик.");
  const id = uid("campaign");
  const platform = payload.platform || "Telegram";
  const campaign = {
    id,
    title: payload.title,
    ...marketFields({...payload,recruitmentStatus:"draft"}),
    ownerId:state.user.id,
    brand: payload.brand?.trim() || state.user.company || "Nord Social",
    description: payload.description,
    budget: Number(payload.budget) || 0,
    platform,
    category: payload.category,
    deadline: payload.deadline,
    requirements: payload.requirements,
    attachments: payload.attachments || [],
    status: "Подбор",
    progress: 10,
    dates: payload.deadline ? `до ${payload.deadline}` : "Без дедлайна",
    goal: payload.goal || payload.description,
    channels: platform.split(",").map((item) => item.trim()).filter(Boolean),
    bloggerIds: [],
    dealIds: [],
    primaryDealId: null,
    createdAt: new Date().toISOString(),
  };

  const nextState = addNotificationToState(
    { ...state, campaigns: [campaign, ...state.campaigns] },
    { type: "campaign", recipientRole:"buyer", title: "Создана новая кампания", text: campaign.title, campaignId: campaign.id },
  );
  return setFullState(nextState).campaigns[0];
};

export const createInvitation = ({ bloggerId, campaignId, campaignDraft, requestKey }) => {
  if ((state.currentRole || "buyer") !== "buyer") throw new Error("Предложение отправляет рекламодатель.");
  if (!state.bloggers.some(b=>b.id===bloggerId)) throw new Error("Автор не найден.");
  if(campaignDraft && !placementPolicy.allowed(campaignDraft.platform)) throw new Error("Заказ рекламы на этой площадке недоступен в РФ.");
  const semanticKey=JSON.stringify([bloggerId,campaignId || campaignDraft]);
  const existing = state.invitations.find(item => (item.semanticKey===semanticKey && item.status!=="Declined") || (requestKey && item.requestKey === requestKey) || (campaignId && item.campaignId === campaignId && item.bloggerId === bloggerId && item.status !== "Declined"));
  if (existing) return existing;
  let nextState = state;
  let targetCampaignId = campaignId;

  if (campaignDraft) {
    const created = createCampaign(campaignDraft);
    nextState = state;
    targetCampaignId = created.id;
  }

  const campaign = nextState.campaigns.find((item) => item.id === targetCampaignId);
  const blogger = nextState.bloggers.find((item) => item.id === bloggerId);
  if (!campaign || !blogger) throw new Error("Кампания или автор не найдены.");
  if (!placementPolicy.allowed(campaign.platform)) throw new Error("Заказ рекламы на этой площадке недоступен в РФ.");
  const invitation = {
    id: uid("inv"),
    requestKey,
    semanticKey,
    terms: { title:campaign.title, budget:campaign.visibility==="open"?campaign.maxPricePerBlogger:Number(campaign.budget), deadline:campaign.deadline, format:campaign.platform, brief:campaign.requirements || campaign.description },
    campaignId: targetCampaignId,
    bloggerId,
    buyerId: nextState.user.id,
    status: "Pending",
    createdAt: new Date().toISOString(),
  };

  nextState = addNotificationToState(
    { ...nextState, invitations: [invitation, ...nextState.invitations] },
    { type: "invitation", recipientRole:"blogger", recipientBloggerId:bloggerId, title: "Новое приглашение", text: `${blogger?.name || "Блогер"} · ${campaign?.title || "Кампания"}`, campaignId: targetCampaignId },
  );
  setFullState(nextState);
  return invitation;
};

export const acceptInvitation = (invitationId) => {
  const invitation = state.invitations.find((item) => item.id === invitationId);
  if (!invitation) return null;
  if (state.currentRole !== "blogger" || invitation.bloggerId !== demoCreatorId) throw new Error("Принять предложение может только приглашенный блогер.");
  if (invitation.status === "Accepted") return getDeal(invitation.dealId) || state.deals.find(d=>d.invitationId===invitation.id) || null;
  if (invitation.status !== "Pending") return null;

  return materializeDeal(invitation);
};

function materializeDeal(invitation, application = null) {
  const campaign = getCampaign(invitation.campaignId);
  const blogger = getBlogger(invitation.bloggerId);
  if (!placementPolicy.allowed(invitation.terms?.format || campaign?.platform)) throw new Error("Заказ рекламы на этой площадке недоступен в РФ.");
  if (!campaign || !blogger) throw new Error("Кампания или автор не найдены.");
  if (campaign.visibility === "open") {
    const slots = capacity(campaign,state.deals);
    if (!slots.remaining || !Number.isSafeInteger(invitation.terms.budget) || invitation.terms.budget < 1 || invitation.terms.budget > slots.budgetLeft || invitation.terms.budget > campaign.maxPricePerBlogger)
      throw new Error("Недостаточно мест или бюджета.");
    if (state.deals.some(d => d.campaignId === campaign.id && d.bloggerId === blogger.id))
      throw new Error("У автора уже есть сделка по этой кампании.");
  }
  const dealId = uid("deal");
  const chatId = uid("chat");
  const number = `D-${3000 + state.deals.length + 1}`;

  const deal = {
    id: dealId,
    number,
    campaignId: campaign.id,
    bloggerId: blogger.id,
    chatId,
    invitationId: application ? null : invitation.id,
    ...(application ? { applicationId: application.id } : {}),
    terms: invitation.terms || {title:campaign.title,budget:campaign.budget,deadline:campaign.deadline,format:campaign.platform,brief:campaign.requirements},
    amount: Number(invitation.terms?.budget ?? campaign.budget) || 0,
    status: dealStages[1],
    stageIndex: 1,
    due: invitation.terms?.deadline || campaign.deadline || "Без дедлайна",
    stage: dealStages[1],
    deliverable: invitation.terms?.brief || campaign.requirements || "Интеграция по брифу",
    report: "",
    review: "",
    createdAt: new Date().toISOString(),
  };

  const chat = {
    id: chatId,
    title: `${campaign.brand} x ${blogger.name}`,
    dealId,
    campaignId: campaign.id,
    bloggerId: blogger.id,
    subtitle: deal.status,
  };

  const message = {
    id: uid("msg"),
    system:true, createdAt:new Date().toISOString(),
    author: "vbloge",
    text: application ? "Отклик принят. Здесь можно согласовать интеграцию." : `Приглашение принято. Здесь можно согласовать детали кампании «${campaign.title}».`,
    mine: false,
    time: "сейчас",
  };

  const nextCampaigns = state.campaigns.map((item) =>
    item.id === campaign.id
      ? {
          ...item,
          bloggerIds: [...new Set([...(item.bloggerIds || []), blogger.id])],
          dealIds: [...new Set([...(item.dealIds || []), dealId])],
          primaryDealId: item.primaryDealId || dealId,
          status: "Активна",
          progress: Math.max(item.progress || 0, 25),
        }
      : item,
  );
  const nextBloggers = state.bloggers.map((item) =>
    item.id === blogger.id
      ? {
          ...item,
          campaignIds: [...new Set([...(item.campaignIds || []), campaign.id])],
          dealIds: [...new Set([...(item.dealIds || []), dealId])],
        }
      : item,
  );
  const nextInvitations = state.invitations.map((item) =>
    item.id === invitation.id ? { ...item, status: "Accepted", acceptedAt: new Date().toISOString(), dealId, chatId } : item,
  );

  let nextState = {
    ...state,
    campaigns: nextCampaigns,
    bloggers: nextBloggers,
    invitations: nextInvitations,
    applications: application ? state.applications.map(item => item.id === application.id ? {...item,status:"accepted",reviewedAt:new Date().toISOString(),resultingDealId:dealId} : item) : state.applications,
    deals: [deal, ...state.deals],
    chatThreads: [chat, ...state.chatThreads],
    messages: { ...state.messages, [chatId]: [...(application?.messages || []).map(note => ({...note,time:new Date(note.createdAt).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})})), message] },
  };

  nextState = addNotificationToState(nextState, { type: "invitation", recipientRole:application ? "blogger" : "buyer", title: application ? "Отклик принят" : `Приглашение принято · ${blogger.displayName || blogger.name}`, text: campaign.title, dealId, chatId });
  nextState = addNotificationToState(nextState, { type: "deal", recipientRole:application ? "buyer" : "blogger", title: "Создана новая сделка", text: `${number} · ${campaign.title}`, dealId, chatId });
  setFullState(nextState);
  return deal;
};

export const declineInvitation = (invitationId) => {
  const invitation = state.invitations.find((item) => item.id === invitationId);
  if (!invitation) return null;
  if (state.currentRole !== "blogger" || invitation.bloggerId !== demoCreatorId) throw new Error("Отклонить предложение может только приглашенный блогер.");
  if (invitation.status !== "Pending") return state;
  const blogger = invitation ? getBlogger(invitation.bloggerId) : null;
  const campaign = invitation ? getCampaign(invitation.campaignId) : null;
  let nextState = {
    ...state,
    invitations: state.invitations.map((item) =>
      item.id === invitationId ? { ...item, status: "Declined", declinedAt: new Date().toISOString() } : item,
    ),
  };
  nextState = addNotificationToState(nextState, { type: "invitation", title: "Приглашение отклонено", text: `${blogger?.name || "Блогер"} · ${campaign?.title || "Кампания"}` });
  return setFullState(nextState);
};

export const advanceDeal = (dealId) => {
  const deal = getDeal(dealId);
  if (!deal) return null;
  const nextIndex = Math.min((deal.stageIndex ?? 0) + 1, dealStages.length - 1);
  const nextStage = dealStages[nextIndex];
  const nextDeals = state.deals.map((item) =>
    item.id === deal.id ? { ...item, stageIndex: nextIndex, stage: nextStage, status: nextStage } : item,
  );
  let nextState = { ...state, deals: nextDeals };

  const enriched = enrichDeal({ ...deal, stageIndex: nextIndex, stage: nextStage, status: nextStage });
  if (nextStage === "Отчет отправлен") {
    nextState = addNotificationToState(nextState, { type: "deal", title: "Отчет отправлен", text: enriched.campaign.title, dealId: deal.id });
  }
  if (nextStage === "Завершено") {
    nextState = addNotificationToState(nextState, { type: "deal", title: "Сделка завершена", text: enriched.campaign.title, dealId: deal.id });
  }
  return setFullState(nextState);
};

export const submitReport = (dealId, report) => {
  let nextState = {
    ...state,
    deals: state.deals.map((deal) =>
      deal.id === dealId ? { ...deal, report, stageIndex: 4, stage: dealStages[4], status: dealStages[4] } : deal,
    ),
  };
  const deal = enrichDeal(nextState.deals.find((item) => item.id === dealId));
  nextState = addNotificationToState(nextState, { type: "deal", title: "Отчет отправлен", text: deal?.campaign?.title || "Сделка", dealId });
  return setFullState(nextState);
};

export const saveReview = (dealId, review) => {
  let nextState = {
    ...state,
    deals: state.deals.map((deal) => (deal.id === dealId ? { ...deal, review } : deal)),
  };
  const deal = enrichDeal(nextState.deals.find((item) => item.id === dealId));
  nextState = addNotificationToState(nextState, { type: "deal", title: "Отзыв сохранен", text: deal?.campaign?.title || "Сделка", dealId });
  return setFullState(nextState);
};

export const addMessage = (chatId, message) => {
  const thread = state.chatThreads.find(t=>t.id===chatId);
  if (!thread) throw new Error("Диалог не найден.");
  const deal = state.deals.find(d=>d.id===thread.dealId);
  const role = state.currentRole || "buyer";
  if (role === "blogger" && deal?.bloggerId !== demoCreatorId) throw new Error("Этот диалог относится к другому автору.");
  if (!String(message.text || "").trim()) return state;
  if ((state.messages[chatId] || []).some(m=>m.id===message.id)) return state;
  message = {createdAt:new Date().toISOString(),...message,fromRole:role,author:role==="buyer"?"Рекламодатель":(getBlogger(demoCreatorId)?.displayName || "Блогер")};
  const messages = {
    ...state.messages,
    [chatId]: [...(state.messages[chatId] || []), message],
  };
  const chatThreads = [thread, ...state.chatThreads.filter(t => t.id !== chatId)];
  const next = addNotificationToState({ ...state, messages, chatThreads }, {
    type: "chat", chatId, messageId:message.id, dealId: thread.dealId,
    recipientRole: role === "blogger" ? "buyer" : "blogger",
    recipientBloggerId: thread.bloggerId,
    title: "Сообщение · " + (getCampaign(thread.campaignId)?.title || thread.title),
    text: message.text.slice(0, 120),
  });
  return setFullState(next);
};

export const addAiHistory = (entry) => setState({ aiHistory: [entry, ...state.aiHistory] });

export const saveAiPlan = (campaignId, plan) =>
  setState({
    aiPlans: {
      ...state.aiPlans,
      [campaignId]: {
        ...(state.aiPlans?.[campaignId] || {}),
        ...plan,
        campaignId,
        updatedAt: new Date().toISOString(),
      },
    },
  }).aiPlans[campaignId];

export const saveAiGeneratedMessage = (message) => {
  const entry = {
    id: uid("ai-msg"),
    createdAt: new Date().toISOString(),
    ...message,
  };
  setState({ aiGeneratedMessages: [entry, ...(state.aiGeneratedMessages || [])].slice(0, 20) });
  return entry;
};

export const addRecentSearch = (query) => {
  const clean = String(query || "").trim();
  if (clean.length < 2) return state;
  return setState({ recentSearches: [clean, ...state.recentSearches.filter((item) => item !== clean)].slice(0, 6) });
};

export function visibleNotice(item, role = state.currentRole || "buyer") {
  const recipient = item.recipientRole || item.role || "all";
  if (recipient !== "all" && recipient !== role) return false;
  if (role === "buyer") return true;
  const owner = item.recipientBloggerId || getDeal(item.dealId)?.bloggerId || getChat(item.chatId)?.bloggerId;
  return owner ? owner === demoCreatorId : !item.dealId && !item.campaignId;
}

export const actorKey = () => state.currentRole === "blogger" ? demoCreatorId : "buyer";
export const isUnread = item => item.unread && !item.readBy?.includes(actorKey());
export const markNotificationsRead = (match = () => true) =>
  setState({ notifications: state.notifications.map(item =>
    visibleNotice(item) && isUnread(item) && match(item)
      ? { ...item, readBy: [...(item.readBy || []), actorKey()] } : item) });

export const messageRole = message => message.fromRole || (message.mine ? "buyer" : "blogger");
export function unreadCount(chatId) {
  const messages = getMessages(chatId);
  const seen = state.readChat?.[actorKey()]?.[chatId];
  const lastSeen = seen ? messages.findIndex(m => m.id === seen) : -1;
  let unread = 0;
  for (let i = messages.length - 1; i > lastSeen; i--) {
    if (messages[i].system) continue;
    if (messageRole(messages[i]) === (state.currentRole || "buyer")) break;
    unread++;
  }
  return unread;
}
export function readConversation(chatId) {
  if (state.currentRole==="blogger" && getChat(chatId)?.bloggerId!==demoCreatorId) return;
  const last = getMessages(chatId).at(-1);
  if (!last) return;
  const key = actorKey();
  setState({ readChat: { ...state.readChat, [key]: { ...state.readChat?.[key], [chatId]: last.id } } });
  markNotificationsRead(item => item.type === "chat" && item.chatId === chatId);
}

export const toggleFavorite = (type, id) => {
  const current = state.favorites?.[type] || [];
  const nextList = current.includes(id) ? current.filter((item) => item !== id) : [id, ...current];
  return setState({
    favorites: {
      ...state.favorites,
      [type]: nextList,
    },
  });
};

export const isFavorite = (type, id) => Boolean(state.favorites?.[type]?.includes(id));

export const resetStore = () => {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(LEGACY_STORAGE_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(LEGACY_ROLE_KEY);
  return setFullState(createInitialState());
};

export const createTestDeal = () => {
  const campaign = state.campaigns[0];
  const blogger = state.bloggers.find((item) => item.id === demoCreatorId) || state.bloggers[0];
  const previousRole=state.currentRole;
  try {
    setRole("buyer");
    const invitation = createInvitation({ bloggerId: blogger.id, campaignId: campaign.id });
    setRole("blogger");
    return acceptInvitation(invitation.id);
  } finally { setRole(previousRole || "buyer"); }
};

export const getCampaign = (id) => state.campaigns.find((campaign) => campaign.id === id);
export const getBlogger = (id) => state.bloggers.find((blogger) => blogger.id === id);
export const getDeal = (id) => state.deals.find((deal) => deal.id === id || deal.number === id);
export const getChat = (id) => state.chatThreads.find((thread) => thread.id === id);
export const getInvitation = (id) => state.invitations.find((invitation) => invitation.id === id);

export const enrichDeal = (deal) => {
  if (!deal) return null;
  return {
    ...deal,
    campaign: getCampaign(deal.campaignId),
    blogger: getBlogger(deal.bloggerId),
    chat: getChat(deal.chatId),
  };
};

export const enrichInvitation = (invitation) => {
  if (!invitation) return null;
  return {
    ...invitation,
    campaign: getCampaign(invitation.campaignId),
    blogger: getBlogger(invitation.bloggerId),
    deal: invitation.dealId ? getDeal(invitation.dealId) : null,
  };
};

export const getDealsForCampaign = (campaignId) => state.deals.filter((deal) => deal.campaignId === campaignId).map(enrichDeal);
export const getDealsForBlogger = (bloggerId) => state.deals.filter((deal) => deal.bloggerId === bloggerId).map(enrichDeal);
export const getInvitationsForBlogger = (bloggerId) => state.invitations.filter((item) => item.bloggerId === bloggerId).map(enrichInvitation);
export const getMessages = (chatId) => state.messages[chatId] || [];

setFullState(state);


function requireMarketBuyer(campaign) {
  if ((state.currentRole || "buyer") !== "buyer" || (campaign.ownerId && campaign.ownerId !== state.user.id))
    throw new Error("Управлять набором может владелец кампании.");
}
export function setRecruitment(id, status) {
  const campaign = getCampaign(id);
  if (campaign?.visibility !== "open") throw new Error("Сначала выберите открытый набор.");
  requireMarketBuyer(campaign);
  const transitions = {draft:["published","closed"],published:["paused","closed"],paused:["published","closed"],closed:[]};
  if (!transitions[campaign.recruitmentStatus]?.includes(status)) throw new Error("Этот переход недоступен.");
  if (status === "published" && !bookable({...campaign,recruitmentStatus:status},state.deals)) throw new Error("Проверьте срок, места и остаток бюджета.");
  marketFields(campaign);
  return setState({campaigns:state.campaigns.map(item=>item.id===id?{...item,recruitmentStatus:status}:item)});
}
export function submitApplication(id, input) {
  if (state.currentRole !== "blogger") throw new Error("Отклик отправляет блогер.");
  const campaign = getCampaign(id);
  const blogger = getBlogger(demoCreatorId);
  if (!campaign || !bookable(campaign,state.deals) || !eligible(campaign,blogger)) throw new Error("Этот набор сейчас недоступен для вашего профиля.");
  if (state.applications.some(item=>item.campaignId===id && item.bloggerId===blogger.id && (activeApplication(item) || item.status==="accepted"))
    || state.deals.some(deal=>deal.campaignId===id && deal.bloggerId===blogger.id)) throw new Error("У вас уже есть отклик или сделка по этой кампании.");
  const proposedPrice = Number(input.proposedPrice);
  if (!Number.isSafeInteger(proposedPrice) || proposedPrice < 1 || proposedPrice > Math.min(campaign.maxPricePerBlogger,capacity(campaign,state.deals).budgetLeft))
    throw new Error("Цена должна укладываться в доступный бюджет кампании.");
  if (!channelsOf(campaign).includes(input.platform) || !placementPolicy.platforms(blogger).includes(input.platform))
    throw new Error("Выберите общую разрешенную площадку.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.availability || "") || input.availability < today() || input.availability > campaign.deadline)
    throw new Error("Дата должна быть в пределах срока кампании.");
  const message = String(input.message || "").trim().slice(0,2000);
  if (!message) throw new Error("Добавьте короткое сообщение.");
  const item = {id:uid("application"),campaignId:id,bloggerId:blogger.id,proposedPrice,message,platform:input.platform,availability:input.availability,
    examples:String(input.examples || "").slice(0,1000),idea:String(input.idea || "").slice(0,1000),status:"submitted",createdAt:new Date().toISOString()};
  setFullState(addNotificationToState({...state,applications:[item,...state.applications]},
    {type:"campaign",recipientRole:"buyer",title:"Новый отклик",text:campaign.title,campaignId:id}));
  return item;
}
export function updateApplication(id, action, text = "") {
  const item = state.applications.find(entry=>entry.id===id);
  if (!item) throw new Error("Отклик не найден.");
  const campaign = getCampaign(item.campaignId);
  if (!campaign) throw new Error("Кампания больше недоступна.");
  const blogger = state.currentRole === "blogger";
  if (blogger) {
    if (item.bloggerId !== demoCreatorId || !["withdraw","message"].includes(action)) throw new Error("Действие недоступно.");
  } else requireMarketBuyer(campaign);
  if (action === "accept" && item.status === "accepted") return getDeal(item.resultingDealId);
  if (!activeApplication(item)) throw new Error("Отклик уже закрыт.");
  if (action === "accept") {
    if (!bookable(campaign,state.deals) || !eligible(campaign,getBlogger(item.bloggerId)) || item.availability < today() || item.availability > campaign.deadline)
      throw new Error("Проверьте условия набора и дату автора.");
    if (!channelsOf(campaign).includes(item.platform)) throw new Error("Площадка больше не входит в условия кампании.");
    return materializeDeal({campaignId:campaign.id,bloggerId:item.bloggerId,
      terms:{title:campaign.title,budget:item.proposedPrice,deadline:item.availability,format:item.platform,brief:campaign.requirements || campaign.description}},item);
  }
  const status = {withdraw:"withdrawn",reject:"rejected",shortlist:"reviewing"}[action];
  const message = String(text).trim().slice(0,2000);
  if (!status && !(action === "message" && message)) throw new Error("Добавьте сообщение.");
  const changed = status ? {...item,status,reviewedAt:new Date().toISOString()} : {...item,messages:[...(item.messages || []),{
    id:uid("msg"),fromRole:blogger?"blogger":"buyer",author:blogger?"Автор":"Закупщик",text:message,createdAt:new Date().toISOString()
  }]};
  setFullState(addNotificationToState({...state,applications:state.applications.map(entry=>entry.id===id?changed:entry)},{
    type:"campaign",applicationId:item.id,recipientRole:blogger?"buyer":"blogger",recipientBloggerId:blogger?null:item.bloggerId,title:status?"Статус отклика обновлен":"Новое сообщение по отклику",text:campaign.title,campaignId:campaign.id
  }));
  return changed;
}
