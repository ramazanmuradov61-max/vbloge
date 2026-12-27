import { marketFields, capacity } from "./marketRules.js";
import { createCampaign, getCampaign, getState, setState, isFavorite, toggleFavorite } from "../store.js";

export const campaignService = {
  list() {
    return getState().campaigns;
  },
  get(id) {
    return getCampaign(id);
  },
  create(payload) {
    return createCampaign(payload);
  },
  changeCover(id,coverPhoto) {
    const {campaigns,currentRole,user}=getState();
    const campaign=getCampaign(id);
    if (!campaign || currentRole!=="buyer" || (campaign.ownerId && campaign.ownerId!==user.id))
      throw new Error("Сменить обложку может только владелец кампании.");
    setState({campaigns:campaigns.map(c=>c.id===id?{...c,coverPhoto}:c)});
  },
  update(id,payload) {
    if((getState().currentRole||"buyer")!=="buyer") throw new Error("Кампанию редактирует закупщик.");
    const campaign=getCampaign(id);
    if(!campaign) throw new Error("Кампания не найдена.");
    const next={title:String(payload.title||"").trim(),budget:Number(payload.budget),deadline:payload.deadline,platform:String(payload.platform||"").trim(),requirements:String(payload.requirements||"").trim()};
    if(!next.title || !Number.isFinite(next.budget) || next.budget<0) throw new Error("Проверьте название и бюджет.");
    if(campaign.visibility==="open") {
      if (campaign.ownerId && campaign.ownerId!==getState().user.id) throw new Error("Кампанию редактирует владелец.");
      Object.assign(next,marketFields({...campaign,...next,...payload,visibility:"open",recruitmentStatus:campaign.recruitmentStatus}));
      for (const key of ["brand","category","description","goal"]) {
        if (typeof payload[key] === "string" && payload[key].trim()) next[key] = payload[key].trim();
      }
      const deals=getState().deals.filter(d=>d.campaignId===id);
      if (next.budget<capacity(campaign,deals).committed || next.targetBloggerCount<deals.length)
        throw new Error("Бюджет и места не могут быть меньше уже согласованных.");
    }
    next.channels=next.platform.split(",").map(s=>s.trim()).filter(Boolean);
    setState({campaigns:getState().campaigns.map(c=>c.id===id?{...c,...next}:c)});
    return getCampaign(id);
  },
  toggleFavorite(id) {
    return toggleFavorite("campaigns", id);
  },
  isFavorite(id) {
    return isFavorite("campaigns", id);
  },
};
