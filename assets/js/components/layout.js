import { actorKey, isUnread, visibleNotice, getState } from "../store.js";
import { preferences } from "../services/preferences.js";
import { demoSwitcher,bindDemoSwitcher } from "./demoSwitcher.js";
import { liquidBottomNav } from "./liquid.js";
import { appHeader } from "./product.js";
import { mobileNavItems, navItems } from "../data.js";
import { breadcrumb, escapeHtml } from "./ui.js";
import { icon } from "./icons.js";
import { animatedBottomNav, bindMediaFallbacks, profileAvatar } from "./premium.js";

const isActive = (currentPath, itemPath) =>
  currentPath === itemPath || (itemPath !== "/home" && currentPath.startsWith(`${itemPath}/`));

const routeLabels = {
  home: "Главная",
  marketplace: "Реклама",
  bloggers: "Блогеры",
  campaigns: "Кампании",
  favorites: "Избранное",
  invitations: "Приглашения",
  deals: "Сделки",
  chat: "Чат",
  notifications: "Уведомления",
  ai: "AI",
  "ai-manager": "AI-план",
  profile: "Профиль",
  company: "Компания",
  stats: "Аналитика",
  calendar: "Календарь",
  wallet: "Кошелек",
  settings: "Настройки",
  dev: "Инструменты",
  about: "О проекте",
};

const buildBreadcrumb = (currentPath) => {
  const parts = currentPath.split("/").filter(Boolean);
  if (!parts.length || parts[0] === "home") return [];
  const base = parts[0];
  return [
    { label: "Главная", href: "#/home" },
    { label: routeLabels[base] || base, href: parts.length > 1 ? `#/${base}` : "" },
    ...parts.slice(1).map(() => ({ label: "Подробнее" })),
  ];
};

// Keep the return path on this history entry only. Direct links retain their usual parent.
let fromConversation;
export const renderShell = ({ currentPath, content }) => {
  const { user, currentRole, notifications = [] } = getState();
  const breadcrumbs = buildBreadcrumb(currentPath);
  const pathParts = currentPath.split("/").filter(Boolean);
  const basePath = pathParts[0] || "home";
  if (fromConversation?.to===currentPath) {
    history.replaceState({...history.state,conversation:fromConversation},"");
  }
  fromConversation=null;
  const entry=history.state?.conversation;
  const returnTo=entry?.actor===actorKey() && entry.to===currentPath ? entry.from : "";
  const currentLabel = returnTo ? "Переписка" : routeLabels[basePath] || "vbloge";
  const parentPath = currentRole==="blogger" && basePath==="campaigns" &&
    getState().campaigns.some(c=>c.id===pathParts[1] && c.visibility==="open") ? "marketplace" : basePath;
  const unreadCount = preferences().notifications?.[0]===false ? 0 : notifications.filter(item=>isUnread(item) && visibleNotice(item)).length;
  const primaryPaths = currentRole === "blogger"
    ? ["/home", "/campaigns", "/invitations", "/deals", "/chat"]
    : ["/home", "/campaigns", "/bloggers", "/deals", "/chat"];
  const workspacePaths = ["/notifications", "/calendar", "/wallet", "/profile"];
  const extraPaths = ["/favorites", "/ai", "/ai-manager", "/company", "/stats", "/settings", "/about", "/dev"];
  const quickActions = currentRole === "blogger"
    ? [
        { href: "#/marketplace/applications", icon:"invitations", title:"Мои отклики", text:"Статусы и переговоры" },
        { href: "#/calendar", icon: "calendar", title: "Обновить календарь", text: "Свободные даты для публикаций" },
        { href: "#/invitations", icon: "invitations", title: "Открыть приглашения", text: "Принять или отклонить" },
        { href: "#/profile", icon: "profile", title: "Мое портфолио", text: "Работы и история сотрудничества" },
      ]
    : [
        { href: "#/campaigns", icon: "plus", title: "Создать кампанию", text: "Пошаговый мастер", createCampaign: true },
        { href: "#/marketplace", icon: "compass", title:"Открытый набор", text:"Посмотреть отклики" },
        { href: "#/bloggers", icon: "users", title: "Найти блогера", text: "Подбор по аудитории" },
        { href: "#/invitations", icon: "invitations", title: "Приглашения", text: "Проверить ответы авторов" },
      ];
  const renderNav = (paths) => navItems
    .filter((item) => paths.includes(item.path))
    .map(
      (item) => `
        <a class="nav-link ${isActive(currentPath, item.path) ? "active" : ""}" href="#${item.path}" ${isActive(currentPath, item.path) ? 'aria-current="page"' : ""}>
          <span class="nav-icon" aria-hidden="true">${icon(item.icon, { size: 19 })}</span>
          <span>${escapeHtml(item.label)}</span>
        </a>
      `,
    )
    .join("");

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <a href="#/home" class="brand" aria-label="vbloge">
          <span class="brand-mark">${icon("logo",{size:24})}</span>
          <span>vbloge</span>
        </a>
        <nav class="nav" aria-label="Основная навигация">
          ${renderNav(primaryPaths)}${currentRole==="blogger"?`<a class="nav-link ${isActive(currentPath,"/marketplace")?"active":""}" href="#/marketplace">${icon("compass")}Найти рекламу</a>`:""}
          ${currentRole==="buyer"?`<a class="nav-link ${isActive(currentPath,"/marketplace")?"active":""}" href="#/marketplace">${icon("compass")}Открытый набор</a>`:""}
          <span class="sidebar-section-label">Рабочее пространство</span>
          ${renderNav(workspacePaths)}
          <details class="sidebar-more">
            <summary>${icon("settings", { size: 18 })}<span>Еще</span>${icon("chevron", { size: 16, className: "sidebar-more-chevron" })}</summary>
            <div class="sidebar-more-list">${renderNav(extraPaths)}</div>
          </details>
        </nav>
      </aside>
      <main class="workspace ${basePath==="chat"?"chat-workspace":""}">
        ${appHeader({user,role:currentRole,unreadCount,basePath:parentPath,detail:pathParts.length>1 || !!returnTo,returnTo,label:currentLabel})}
        ${demoSwitcher(currentPath)}
        ${breadcrumbs.length ? breadcrumb(breadcrumbs) : ""}
        ${content}
      </main>
      ${liquidBottomNav({ items: currentRole==="blogger"?mobileNavItems.map(item=>item.path==="/campaigns"?{...item,path:"/marketplace",label:"Реклама"}:item):mobileNavItems, currentPath })}
      <div class="quick-action-backdrop" data-quick-action-sheet aria-hidden="true" inert>
        <section class="quick-action-sheet" role="dialog" aria-modal="true" aria-labelledby="quick-action-title">
          <div class="quick-action-sheet-handle" aria-hidden="true"></div>
          <header>
            <div><h2 id="quick-action-title">Что сделать?</h2><p>${currentRole === "blogger" ? "Продолжите работу с брендами" : "Запустите следующий рабочий шаг"}</p></div>
            <button class="icon-button" type="button" data-quick-action-close aria-label="Закрыть">${icon("close", { size: 20 })}</button>
          </header>
          <div class="quick-action-sheet-list">
              <a href="#/ai"><span class="quick-action-sheet-icon">${icon("ai")}</span><span><strong>AI-редактор</strong><small>${currentRole==="blogger"?"Сценарий и план съёмки":"Бриф, ТЗ и сценарий"}</small></span>${icon("chevron")}</a>
            ${quickActions.map((action) => `
              <a href="${action.href}" ${action.createCampaign ? "data-create-campaign" : ""}>
                <span class="quick-action-sheet-icon" aria-hidden="true">${icon(action.icon, { size: 20 })}</span>
                <span><strong>${escapeHtml(action.title)}</strong><small>${escapeHtml(action.text)}</small></span>
                ${icon("chevron", { size: 18 })}
              </a>
            `).join("")}
          </div>
        </section>
      </div>
    </div>
  `;
};

export const mountShell = router => {
  bindDemoSwitcher(router);
  document.body.classList.remove("quick-action-open");
  bindMediaFallbacks(document);
  if (!window.vblogeViewportBound && window.visualViewport) {
    window.vblogeViewportBound=true;
    const updateKeyboard=()=>{
      document.documentElement.style.setProperty("--visible-height",window.visualViewport.height+"px");
      document.documentElement.style.setProperty("--visible-top",window.visualViewport.offsetTop+"px");
      document.body.classList.toggle("keyboard-open",window.visualViewport.height < window.innerHeight * .78 && /INPUT|TEXTAREA/.test(document.activeElement?.tagName || ""));
    };
    updateKeyboard();
    window.visualViewport.addEventListener("resize",updateKeyboard);
    window.visualViewport.addEventListener("scroll",updateKeyboard);
    document.addEventListener("focusin",updateKeyboard);
    document.addEventListener("focusout",()=>requestAnimationFrame(updateKeyboard));
  }
  window.vblogeShellController?.abort();
  const controller = new AbortController();
  window.vblogeShellController = controller;
  const options = { signal: controller.signal };
  document.querySelector(".chat-window")?.addEventListener("click",event=>{
    const anchor=event.target.closest('a[href^="#/"]');
    if (!anchor || anchor.hash==="#/chat" || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const thread=document.querySelector("[data-thread-id]")?.dataset.threadId;
    if (thread) fromConversation={actor:actorKey(),previous:router.current(),from:"/chat/"+thread,to:anchor.hash.slice(1)};
  },options);
  document.querySelector("[data-back-to-chat]")?.addEventListener("click",event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const source=history.state?.conversation;
    if (source && source.from===source.previous) {
      event.preventDefault();
      history.back();
    }
  },options);
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches && matchMedia("(pointer:fine)").matches) document.querySelectorAll(".premium-hero").forEach(hero=>{
    hero.addEventListener("pointermove",event=>{const rect=hero.getBoundingClientRect();hero.style.setProperty("--parallax-x",`${(event.clientX-rect.left-rect.width/2)/80}px`);hero.style.setProperty("--parallax-y",`${(event.clientY-rect.top-rect.height/2)/50}px`);},options);
    hero.addEventListener("pointerleave",()=>{hero.style.setProperty("--parallax-x","0px");hero.style.setProperty("--parallax-y","0px");},options);
  });
  document.querySelectorAll("[data-ai-campaign]").forEach(link => link.addEventListener("click", () => {
    sessionStorage.setItem("vbloge.aiCampaign", link.dataset.aiCampaign);
    if(link.dataset.aiMode) sessionStorage.setItem("vbloge.aiMode", link.dataset.aiMode);
  }, options));
  const cards = [...document.querySelectorAll(".portfolio-card")];
  cards.forEach((card, start) => card.addEventListener("click", event => {
    event.preventDefault();
    let index = start;
    const dialog = document.createElement("dialog");
    dialog.className = "portfolio-dialog";
    dialog.innerHTML = `<header class="section-title"><h2>Работа автора</h2><form method="dialog"><button class="icon-button" aria-label="Закрыть">${icon("close")}</button></form></header>
      <img alt=""><p></p><footer class="section-title" ${cards.length<2?"hidden":""}>
      <button class="icon-button" data-previous aria-label="Предыдущая работа">${icon("back")}</button>
      <span aria-live="polite"></span><button class="icon-button" data-next aria-label="Следующая работа">${icon("chevron")}</button></footer>`;
    const show = step => {
      index = (index + cards.length + step) % cards.length;
      const current = cards[index];
      const image = dialog.querySelector("img");
      image.src = current.querySelector("img").src;
      image.alt = current.querySelector("strong").textContent;
      dialog.querySelector("h2").textContent = image.alt;
      dialog.querySelector("p").textContent = current.querySelector("small").textContent;
      dialog.querySelector("[aria-live]").textContent = `${index+1} из ${cards.length}`;
    };
    dialog.querySelector("[data-previous]").onclick = ()=>show(-1);
    dialog.querySelector("[data-next]").onclick = ()=>show(1);
    dialog.addEventListener("keydown",event=>{
      if (event.key==="ArrowLeft") show(-1);
      if (event.key==="ArrowRight") show(1);
    });
    dialog.addEventListener("close",()=>{ dialog.remove();card.focus({preventScroll:true}); });
    options.signal.addEventListener("abort",()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    show(0);
    dialog.showModal();
  }, options));
  const sheet = document.querySelector("[data-quick-action-sheet]");
  const trigger = document.querySelector("[data-quick-create]");

  const setOpen = (open) => {
    if (!sheet || !trigger) return;
    sheet.classList.toggle("is-open", open);
    sheet.setAttribute("aria-hidden", String(!open));
    sheet.toggleAttribute("inert", !open);
    trigger.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("quick-action-open", open);
    if (open) requestAnimationFrame(() => sheet.querySelector("a, button")?.focus());
    else trigger.focus({ preventScroll: true });
  };

  trigger?.addEventListener("click", () => setOpen(true), options);
  sheet?.querySelector("[data-quick-action-close]")?.addEventListener("click", () => setOpen(false), options);
  sheet?.addEventListener("click", (event) => {
    if (event.target === sheet) setOpen(false);
  }, options);
  document.addEventListener("keydown", (event) => {
    if (!sheet?.classList.contains("is-open")) return;
    if (event.key === "Escape") setOpen(false);
    if (event.key === "Tab") {
      const nodes = [...sheet.querySelectorAll("a, button")];
      const first = nodes[0], last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }, options);
  sheet?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setOpen(false), options));
  sheet?.querySelector("[data-create-campaign]")?.addEventListener("click", () => {
    window.sessionStorage.setItem("vbloge.openCampaignCreate", "1");
  }, options);
};

export const renderPublicLayout = (content) => `
  <main class="auth-layout">
    <section class="auth-visual">
      <a href="#/home" class="brand">
        <span class="brand-mark">${icon("logo",{size:24})}</span>
        <span>vbloge</span>
      </a>
      <div class="auth-visual-copy">
        <h1>От идеи до оплаченной публикации</h1>
        <p class="lead">vbloge показывает текущий этап и следующий шаг по каждой интеграции.</p>
      </div>
    </section>
    <section class="auth-panel">${content}</section>
  </main>
`;
