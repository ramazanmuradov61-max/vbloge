import { emptyState, escapeHtml, pageHeader, productText } from "../components/ui.js";
import { actionCenterService } from "../services/actionCenterService.js";
import { getCampaign, getDeal, getChat, getState, markNotificationsRead, visibleNotice, isUnread } from "../store.js";
import { icon } from "../components/icons.js";


const groupLabels = {
  critical: {
    title: "Срочно",
    text: "То, что важно сделать сейчас.",
  },
  important: {
    title: "Важно",
    text: "Сделки, приглашения и отчёты",
  },
  info: {
    title: "Другие события",
    text: "Короткие подсказки по работе.",
  },
  success: {
    title: "Готово",
    text: "Завершенные действия.",
  },
};

import { campaignThumbnail } from "../components/premium.js";

function actionCard(item) {
  const [,section,id]=item.href.split("/");
  const campaign=getCampaign(section==="campaigns"?id:section==="chat"?getChat(id)?.campaignId:getDeal(id)?.campaignId);
  const unread=item.meta==="Новое";
  const article=item.id.startsWith("notification-")?item.id.slice(13):"";
  const text=/^(PD-|DL-|D-|VB-|#)/i.test(item.text) ? campaign?.title : item.text;
  const photo=campaign?campaignThumbnail({campaign,className:"notice-image"}):
    `<span class="action-center-icon">${icon(section==="invitations"?"invitations":item.tone==="success"?"check":"notifications",{size:20})}</span>`;
  return `<a class="action-center-card ${escapeHtml(item.tone)}" data-notice="${escapeHtml(article)}" data-unread="${unread}" href="${escapeHtml(item.href)}">
    ${photo}
    <span class="action-center-copy">
      <small>${escapeHtml(item.source)}${unread?" · Новое":""}</small>
      <strong>${escapeHtml(productText(item.title))}</strong>
      ${text?`<span>${escapeHtml(productText(text))}</span>`:""}
    </span>
    ${icon("chevron",{size:16})}
  </a>`;
}

const group = (key, items, { collapsible = false } = {}) => {
  if (!items.length) return "";
  const labels = groupLabels[key];
  const cards = `
    <div class="action-center-grid">
      ${items.map(actionCard).join("")}
    </div>
  `;
  const body = `
      <div class="workflow-section-head">
        <div>
          <h2>${escapeHtml(labels.title)}</h2>
          <small>${escapeHtml(labels.text)}</small>
        </div>
        <span class="status ${key === "critical" ? "red" : key === "important" ? "orange" : key === "success" ? "green" : "blue"}">${items.length}</span>
      </div>
      ${cards}
  `;
  return collapsible
    ? `<details class="product-disclosure action-center-group ${key}"><summary><span><strong>${escapeHtml(labels.title)}</strong><small>${items.length} событий</small></span>${icon("chevron", { size: 18 })}</summary><div class="disclosure-content">${cards}</div></details>`
    : `<section class="action-center-group ${key}">${body}</section>`;
};

export const notificationsView = {
  title: "Центр действий",
  render() {
    const role = getState().currentRole || "buyer";
    const groups = actionCenterService.grouped({ role });
    const unread=getState().notifications.filter(n=>visibleNotice(n) && isUnread(n)).length;
    const fresh=actionCenterService.list({role,limit:Infinity}).filter(item=>item.meta==="Новое");

    return `
      <section class="page activity-center smart-action-center-page">
        ${pageHeader({
          title: "Уведомления",
          lead: unread ? `Непрочитанные · ${unread}` : "Все уведомления прочитаны",
          actions: unread?`<button class="icon-button" type="button" id="read-all" aria-label="Отметить все прочитанными">${icon("check", { size: 19 })}</button>`:"",
        })}
        <div class="niche-rail"><button type="button" data-stream="all" aria-pressed="true">Все</button>
          <button type="button" data-stream="fresh" aria-pressed="false">Новые · ${unread}</button></div>
        <div class="notice-stream" data-notice-stream="all">
          ${group("critical",groups.critical)}
          ${group("important",groups.important)}
          ${group("info",groups.info,{collapsible:true})}
          ${group("success",groups.success,{collapsible:true})}
          ${!Object.values(groups).some(items=>items.length)?emptyState("Новых задач нет."):""}
        </div>
        <div class="action-center-grid" data-notice-stream="fresh" hidden>
          ${fresh.map(actionCard).join("") || emptyState("Новых уведомлений нет.")}
        </div>
      </section>
    `;
  },
  mount({ router }) {
    const filters=document.querySelectorAll("[data-stream]");
    filters.forEach(button=>button.onclick=()=>{
      filters.forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
      document.querySelectorAll("[data-notice-stream]").forEach(panel=>panel.hidden=panel.dataset.noticeStream!==button.dataset.stream);
    });
    document.querySelectorAll("[data-notice]").forEach(a=>a.addEventListener("click",()=>{
      const note=getState().notifications.find(item=>item.id===a.dataset.notice);
      if (!note) return;
      if (note.applicationId) sessionStorage.setItem("vbloge.openTerms",note.applicationId);
      if (note.chatId && note.messageId) sessionStorage.setItem("vbloge.jump."+note.chatId,note.messageId);
      if(isUnread(note)) markNotificationsRead(item=>item.id===note.id);
    }));
    document.querySelector("#read-all")?.addEventListener("click", () => {
      markNotificationsRead();
      const toast = document.createElement("div");
      toast.className = "role-toast success";
      toast.textContent = "Все уведомления прочитаны";
      document.body.append(toast);
      window.setTimeout(() => toast.remove(), 1500);
      router.replace("/notifications");
    });
  },
};
