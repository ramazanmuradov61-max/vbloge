import { formatDate, escapeHtml, money, pageHeader, smartEmptyState, statusBadge } from "../components/ui.js";
import { demoCreatorId, acceptInvitation, declineInvitation, enrichInvitation, getState } from "../store.js";
import { profileAvatar, campaignThumbnail } from "../components/premium.js";
import { permissionService } from "../services/permissionService.js";
import { icon } from "../components/icons.js";

const invitationStatus = (status) =>
  status === "Pending" ? "Ожидает ответа" : status === "Accepted" ? "Принято" : status === "Declined" ? "Отклонено" : status;

export const invitationsView = {
  title: "Приглашения",
  render() {
    const state = getState();
    const invitations = state.invitations
      .filter((invitation) => state.currentRole !== "blogger" || invitation.bloggerId === demoCreatorId)
      .map(enrichInvitation);

    return `
      <section class="page">
        ${pageHeader({
          title: "Приглашения",
          lead: invitations.length ? `${invitations.length} предложений от брендов` : "Новые предложения появятся здесь",
        })}
        <p data-offer-status role="status" hidden></p>${
          invitations.length
            ? `<div class="invitation-list">
                ${invitations
                  .map(
                    (invitation) => `
                      <article class="invitation-row">
                        <div class="invitation-main">
                          ${campaignThumbnail({campaign:invitation.campaign,className:"invitation-photo"})}
                          <div>
                            <h2>${escapeHtml(invitation.campaign.title)}</h2>
                            <p class="meta">${escapeHtml(invitation.campaign.brand)}</p>
                            ${state.currentRole!=="blogger" ? `<a class="offer-person" href="#/bloggers/${invitation.bloggerId}">${profileAvatar({person:invitation.blogger,size:"xs"})}${escapeHtml(invitation.blogger?.displayName || invitation.blogger?.name)}</a>`:""}
                          </div>
                          ${statusBadge(invitationStatus(invitation.status))}
                        </div>
                        <div class="invitation-facts">
                          <span><small>Бюджет</small><strong>${money(invitation.terms?.budget ?? invitation.deal?.amount ?? invitation.campaign.budget)}</strong></span>
                          <span><small>Дедлайн</small><strong>${escapeHtml(formatDate(invitation.terms?.deadline || invitation.deal?.due || invitation.campaign.deadline))}</strong></span>
                        </div>
                        <details class="offer-brief"><summary>Формат и согласованное ТЗ</summary><p>${escapeHtml(invitation.terms?.format || invitation.campaign.platform)}</p><p>${escapeHtml(invitation.terms?.brief || invitation.campaign.requirements)}</p></details>
                        ${
                          invitation.status === "Pending"
                            ? state.currentRole!=="blogger" ? !state.demoMode ? '<p class="meta">Ждём ответ блогера</p>' : `<button type="button" class="btn secondary" data-demo-person="${escapeHtml(invitation.bloggerId)}">${icon("swap",{size:16})}Ответить за автора</button>` : `<div class="invitation-actions">
                                <button class="btn" type="button" data-accept="${invitation.id}" ${permissionService.disabledAttr(permissionService.canAcceptInvitation())}>Принять</button>
                                <button class="btn ghost" type="button" data-decline="${invitation.id}" ${permissionService.disabledAttr(permissionService.canDeclineInvitation())}>Отклонить</button>
                              </div>`
                            : invitation.deal
                              ? `<a class="list-next" href="#/deals/${invitation.deal.id}"><span>Продолжить сделку</span>${icon("chevron", { size: 18 })}</a>`
                              : ""
                        }
                      </article>
                    `,
                  )
                  .join("")}
              </div>`
            : smartEmptyState({
                title: "Приглашений пока нет",
                text: "Новые предложения от брендов появятся здесь.",
                action: { href: "#/campaigns", label: "Смотреть кампании" },
              })
        }
      </section>
    `;
  },
  mount({ router }) {
    document.querySelectorAll("[data-accept]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!permissionService.canAcceptInvitation()) return;
        let deal;
        try { deal = acceptInvitation(button.dataset.accept); }
        catch(error) {
          const message = document.querySelector("[data-offer-status]");
          message.hidden = false;
          message.textContent = error.message;
          button.before(message);
          return;
        }
        router.go(deal ? `/deals/${deal.id}` : "/invitations");
      });
    });
    document.querySelectorAll("[data-decline]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!permissionService.canDeclineInvitation()) return;
        declineInvitation(button.dataset.decline);
        router.replace("/invitations");
      });
    });
  },
};
