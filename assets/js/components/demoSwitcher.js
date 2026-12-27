import { demoCreatorId, getBlogger, getChat, getDeal, getState, setRole } from "../store.js";
import { profileAvatar } from "./premium.js";
import { escapeHtml as e } from "./ui.js";
import { icon } from "./icons.js";

function contextCreator(path) {
  const [,section,id] = path.split("/");
  if (section==="deals" && id) return getDeal(id)?.bloggerId;
  if (section==="chat" && id) return getChat(id)?.bloggerId;
  if (section==="bloggers" && id) return id;
  if (section==="invitations") return getState().invitations.find(item=>item.status==="Pending")?.bloggerId;
}

export function demoSwitcher(path) {
  const state = getState();
  if (!state.demoMode) return "";
  const context = contextCreator(path);
  const preferred = context || demoCreatorId;
  const authors = [...state.bloggers].sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
  const buyer = {id:"buyer",mediaKey:"anna-morozova",name:"Анна Морозова"};
  return `<dialog class="demo-picker" aria-labelledby="demo-heading">
    <header class="section-title"><h2 id="demo-heading">Войти в роли</h2>
      <form method="dialog"><button class="icon-button" aria-label="Закрыть">${icon("close")}</button></form></header>
    <p class="meta">Демо-профили и показатели. Действия сохраняются в этом браузере.</p>
    <label class="mobile-inline-search">${icon("search")}<input type="search" placeholder="Имя или тематика" aria-label="Найти участника" data-demo-search></label>
    <div class="demo-people">
    ${[buyer,...authors].map(person => {
      const current = state.currentRole==="blogger" ? person.id===demoCreatorId : person===buyer;
      const title = person.displayName || person.name;
      const caption = person===buyer ? `Закупщик · ${state.company.name}` : person.id===context ? "Блогер · участник" : `Блогер · ${person.category}`;
      return `<button type="button" class="demo-person" data-demo-person="${e(person.id)}" aria-pressed="${current}">
        ${profileAvatar({person,size:"sm"})}<span><strong>${e(title)}</strong><small>${e(caption)}</small></span>${icon(current?"check":"arrow",{size:18})}
      </button>`;
    }).join("")}
    <p hidden data-demo-empty class="meta">Такого участника нет. Попробуйте другое имя.</p></div>
    <a class="btn secondary" href="#/dev">Сценарии и сброс демо</a>
  </dialog>`;
}

export function bindDemoSwitcher(router) {
  const dialog = document.querySelector(".demo-picker");
  if (!dialog) return;
  const path = router.current();
  const context = contextCreator(path);
  function choose(id) {
    const buyer = id==="buyer";
    if (buyer) setRole("buyer");
    else if (getBlogger(id)) setRole("blogger",id);
    else return;
    dialog.close();
    const stay = /^\/(home|profile|wallet|invitations|calendar|stats|notifications|campaigns)(\/|$)/.test(path)
      || (/^\/(chat|deals)(\/|$)/.test(path) && (buyer || !context || id===context));
    router.go(stay ? path : "/home");
  }
  document.querySelector("[data-switch-demo]")?.addEventListener("click",()=>dialog.showModal());
  document.querySelectorAll("[data-demo-person]").forEach(button=>{
    button.addEventListener("click",()=>choose(button.dataset.demoPerson));
  });
  dialog.addEventListener("keydown",event=>{
    if (event.key === "Escape") {event.preventDefault();dialog.close();}
  });
  const list = [...dialog.querySelectorAll(".demo-person")];
  dialog.addEventListener("close",()=>{
    dialog.querySelector("[data-demo-search]").value="";
    dialog.querySelector("[data-demo-empty]").hidden=true;
    list.forEach(button=>button.hidden=false);
  });
  dialog.querySelector("[data-demo-search]").addEventListener("input",event=>{
    const term = event.target.value.trim().toLowerCase();
    for (const button of list) button.hidden = !button.textContent.toLowerCase().includes(term);
    dialog.querySelector("[data-demo-empty]").hidden = list.some(button=>!button.hidden);
  });
}
