import { demoCreatorId, getState } from "../store.js";
import { reviewService } from "./reviewService.js";
import { audienceSize } from "./marketRules.js";

const count = value => {
  const number=audienceSize(value);
  return Number.isFinite(number) ? Math.max(0,Math.round(number)) : 0;
};

export const analyticsService = {
  getDashboard() {
    const data = getState();
    const isCreator = data.currentRole === "blogger";
    const own = row => row.bloggerId === demoCreatorId;
    const state = !isCreator ? data : {
      deals: data.deals.filter(own),
      invitations: data.invitations.filter(own),
      campaigns: data.campaigns.filter(c=>data.deals.some(d=>own(d) && d.campaignId===c.id)),
      reviews: data.reviews.filter(r=>r.targetId===demoCreatorId),
    };
    const activeDeals = state.deals.filter((deal) => deal.stageIndex < 6).length;
    const completedDeals = state.deals.filter((deal) => deal.stageIndex >= 6).length;
    const totalBudget = state.deals.reduce((sum, deal) => sum + Number(deal.amount || 0), 0);
    const averageBudget = state.deals.length ? Math.round(totalBudget / state.deals.length) : 0;
    const acceptedInvitations = state.invitations.filter((item) => item.status === "Accepted").length;
    const invitationConversion = state.invitations.length ? Math.round((acceptedInvitations / state.invitations.length) * 100) : 0;
    const completionRate = state.deals.length ? Math.round((completedDeals / state.deals.length) * 100) : 0;
    const averageRating = reviewService.averageRating(isCreator?demoCreatorId:data.company.id);
    const reports=state.deals.flatMap(deal=>{
      const report=data.dealReports?.[deal.id];
      if (!report || deal.stageIndex<4 || report.reviewStatus==="Нужны правки") return [];
      const campaign=state.campaigns.find(c=>c.id===deal.campaignId);
      return [{deal,campaign,reach:count(report.reach),views:count(report.views),clicks:count(report.clicks)}];
    }).sort((a,b)=>b.reach-a.reach);
    const total = field => reports.reduce((sum,row)=>sum+row[field],0);
    const reach=total("reach"), views=total("views"), clicks=total("clicks");
    const upcoming=state.deals.filter(d=>d.stageIndex<6 && d.due && new Date(d.due+"T23:59:59")>=Date.now()
      && new Date(d.due+"T00:00:00")<=Date.now()+7*86400000).length;
    return {
      reach,views,clicks,reports,upcoming,
      campaignsCount: state.campaigns.length,
      dealsCount: state.deals.length,
      activeDeals,
      completedDeals,
      totalBudget,
      averageBudget,
      averageRating,
      invitationConversion,
      successfulDeals: completedDeals,
      completionRate,
    };
  },
};
