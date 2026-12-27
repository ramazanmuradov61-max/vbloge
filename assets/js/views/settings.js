import { preferences, preferencesKey } from "../services/preferences.js";
import { pageHeader } from "../components/ui.js";
import { icon } from "../components/icons.js";

export const settingsView = {
  title: "Настройки",
  render() {
    return `
      <section class="page">
        ${pageHeader({
          title: "Настройки",
          lead: "Настройки демо-профиля в этом браузере",
        })}
        <section class="product-section">
          <h2>Уведомления</h2>
          <form class="settings-list">
            <label class="settings-row">
              <span class="settings-row-icon">${icon("notifications", { size: 18 })}</span>
              <span><strong>Сделки и сообщения</strong><small>Счётчик непрочитанных уведомлений</small></span>
              <input type="checkbox" checked aria-label="Уведомления о сделках и сообщениях" />
            </label>
            <label class="settings-row">
              <span class="settings-row-icon">${icon("chat", { size: 18 })}</span>
              <span><strong>Письма</strong><small>Почтовая рассылка в демо отключена</small></span>
              <input type="checkbox" disabled aria-label="Уведомления по электронной почте" />
            </label>
            <label class="settings-row">
              <span class="settings-row-icon">${icon("analytics", { size: 18 })}</span>
              <span><strong>Итоги недели</strong><small>Показывать сводку в аналитике</small></span>
              <input type="checkbox" aria-label="Еженедельная сводка" />
            </label>
          </form>
        </section>

        <details class="product-disclosure settings-integrations">
          <summary><span>${icon("settings", { size: 18 })}<strong>Реквизиты кампаний</strong></span>${icon("chevron", { size: 18 })}</summary>
          <form class="disclosure-content form">
            <div class="field"><label>Сайт компании</label><input type="url" name="website" placeholder="https://ваша-компания.ru" /></div>
            <div class="field"><label>Метка кампании</label><input name="campaignTag" value="utm_source=vbloge&utm_campaign={campaign}" /></div>
            <button class="btn" type="submit">Сохранить</button><p role="status" data-settings-status></p>
          </form>
        </details>
      </section>
    `;
  },
  mount({router}) {
    const key = preferencesKey();
    let saved = preferences();
    const toggles = [...document.querySelectorAll('.settings-list input')];
    toggles.forEach((input,index) => {
      if(input.disabled) return;
      if(saved.notifications?.[index] !== undefined) input.checked = saved.notifications[index];
      input.addEventListener("change", () => { saved.notifications = toggles.map(node => node.checked); localStorage.setItem(key,JSON.stringify(saved)); if(index===0) router.replace("/settings"); });
    });
    const form = document.querySelector('.settings-integrations form');
    for(const key of ["website","campaignTag"]) if(saved[key]) form.elements[key].value = saved[key];
    form?.addEventListener("submit", event => {
      event.preventDefault();
      saved = {...saved, website:form.elements.website.value, campaignTag:form.elements.campaignTag.value};
      localStorage.setItem(key,JSON.stringify(saved));
      form.querySelector("[data-settings-status]").textContent = "Настройки сохранены";
    });
  },
};
