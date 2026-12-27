import { formatDate, escapeHtml as e, money, statusBadge } from "../components/ui.js";
import { demoCreatorId, actorKey, readConversation, unreadCount, addMessage, enrichDeal, getChat, getDeal, getMessages, getState } from "../store.js";
import { localPhoto, storageMessage } from "../components/localPhoto.js";
import { icon } from "../components/icons.js";
import { campaignThumbnail, profileAvatar } from "../components/premium.js";
import { conversationFiles, draftKey, mine, photoSource, reviseMessage, safeLink } from "../services/conversationService.js";

const creator = () => getState().currentRole==="blogger";
const peerName = deal => creator()?deal.campaign.brand:deal.blogger.displayName || deal.blogger.name;
const peerLink = deal => creator()?`#/campaigns/${e(deal.campaignId)}`:`#/bloggers/${e(deal.bloggerId)}`;
const peerImage = deal => creator()
  ? campaignThumbnail({campaign:deal.campaign,className:"chat-brand"})
  : profileAvatar({person:deal.blogger,size:"md"});
const memory = () => "vbloge.inbox."+actorKey();
const shortTime = m => m?.createdAt ? new Date(m.createdAt).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"}) : m?.time || "";
function dateLabel(value) {
  if (!value) return "";
  const time=new Date(value), now=new Date();
  if (time.toDateString()===now.toDateString()) return "Сегодня";
  now.setDate(now.getDate()-1);
  if (time.toDateString()===now.toDateString()) return "Вчера";
  return time.toLocaleDateString("ru-RU",{day:"numeric",month:"short"});
}
const button=(key,title,attrs="")=>`<button type="button" class="icon-button" aria-label="${title}" title="${title}" ${attrs}>${icon(key)}</button>`;
const dialogHead=(title)=>`<header class="section-title"><h2>${e(title)}</h2><form method="dialog"><button class="icon-button" aria-label="Закрыть">${icon("close")}</button></form></header>`;

function row({thread,deal},active) {
  const last=getMessages(thread.id).at(-1);
  const unread=unreadCount(thread.id);
  const draft=localStorage.getItem(draftKey(thread.id));
  const day=dateLabel(last?.createdAt);
  const preview=last?.text || thread.subtitle || "Начать диалог";
  return `<a class="conversation-list-item" href="#/chat/${e(thread.id)}" data-thread-row="${e(thread.id)}" ${active?"aria-current=page":""}>
    <span class="peer-photo">${peerImage(deal)}${creator()?"":campaignThumbnail({campaign:deal.campaign,className:"peer-project"})}</span>
    <span class="conversation-list-copy">
      <strong>${e(peerName(deal))}</strong>
      <span class="thread-context">${e(deal.campaign.title)}</span>
      <span class="thread-preview">${draft?`<b>Черновик</b> ${e(draft)}`:`${mine(last || {})?"Вы · ":""}${last?.attachment?icon(photoSource(last.attachment)?"image":"link",{size:14}):""} ${e(preview)}`}</span>
    </span>
    <span class="conversation-list-meta"><time>${e(day && day!=="Сегодня"?day:shortTime(last))}</time>
      ${unread?`<b class="unread-badge">${unread}</b>`:""}</span>
  </a>`;
}
function inbox(threads,active) {
  const count=threads.filter(t=>unreadCount(t.thread.id)).length;
  return `<section class="inbox">
    <div class="inbox-controls">
      <header><h1>Сообщения</h1><a href="#/deals" aria-label="Перейти к сделкам">${icon("deals",{size:17})}Сделки</a></header>
      <label class="inbox-search">${icon("search")}<input type="search" placeholder="Имя, кампания или сообщение" aria-label="Найти диалог" data-thread-search-input></label>
      <div class="inbox-tabs">${[["all","Все"],["unread","Новые"+(count?" · "+count:"")],["active","В работе"],["draft","Черновики"]].map(([key,title])=>`<button type="button" data-thread-filter="${key}" aria-pressed="${key==="all"}">${title}</button>`).join("")}</div>
    </div>
    <div class="conversation-list">${threads.map(t=>row(t,t.thread.id===active)).join("")}
      <div data-chat-empty hidden><strong>Диалогов не найдено</strong><p class="meta">Измените запрос или выберите другой фильтр.</p><button class="btn secondary" data-clear-search>Сбросить</button></div>
    </div>
  </section>`;
}

const excerpt = m => (m?.text || "Сообщение").slice(0,100);
function transcript(thread,deal) {
  const messages=getMessages(thread.id);
  const byId=new Map(messages.map(m=>[m.id,m]));
  const partner=creator()?"buyer":deal.bloggerId;
  const seen=getState().readChat?.[partner]?.[thread.id];
  const lastRead=seen?messages.findIndex(m=>m.id===seen):-1;
  let previous="";
  return messages.map((m,i)=>{
    const day=dateLabel(m.createdAt);
    const heading=day && day!==previous?`<div class="chat-day">${e(day)}</div>`:"";
    previous=day;
    if (m.system) return heading+`<p class="system-message">${e(m.text)}</p>`;
    const image=photoSource(m.attachment);
    const url=safeLink(m.attachment?.url || m.text);
    const quoted=byId.get(m.replyTo);
    const read=i<=lastRead;
    return `${heading}<div class="message ${mine(m)?"mine":""}" data-message="${e(m.id)}">
      ${quoted?`<button class="chat-quote" data-quote="${e(quoted.id)}"><strong>${mine(quoted)?"Вы":e(peerName(deal))}</strong><span>${e(excerpt(quoted))}</span></button>`:""}
      ${image?`<button type="button" class="message-image" data-chat-photo="${e(m.id)}" aria-label="Открыть фото"><img src="${image}" alt="${e(m.attachment.title)}" loading="lazy"></button>`:""}
      ${url?`<a class="message-attachment" href="${e(url)}" target="_blank" rel="noopener noreferrer">${icon("link",{size:18})}${e(m.attachment?.title || m.text)}</a>`:""}
      <button type="button" class="message-body" data-actions="${e(m.id)}" aria-label="Действия с сообщением · ${e(excerpt(m))}">
        ${url?"":`<span>${e(m.text)}</span>`}<small>${m.editedAt?"изменено · ":""}${e(shortTime(m))}${mine(m)?`<span aria-label="${read?"Прочитано":"Отправлено"}">${icon(read?"read":"check",{size:15})}</span>`:""}</small>
      </button>
    </div>`;
  }).join("") || '<p class="system-message">Здесь можно согласовать детали размещения.</p>';
}
function sharedFiles(thread) {
  const files=conversationFiles(thread);
  const photos=files.filter(f=>photoSource(f));
  const links=files.filter(f=>safeLink(f.url));
  return `${photos.length?`<h3>Фото · ${photos.length}</h3><div class="shared-grid">${photos.map(f=>`<button data-chat-photo="${e(f.messageId)}"><img loading="lazy" src="${photoSource(f)}" alt="${e(f.title)}"></button>`).join("")}</div>`:""}
    ${links.length?`<h3>Ссылки · ${links.length}</h3>${links.map(f=>`<a class="shared-link" href="${e(safeLink(f.url))}" target="_blank" rel="noopener noreferrer">${icon("link")}<span>${e(f.title || f.url)}<small>${e(new URL(f.url).hostname)}</small></span>${icon("arrow")}</a>`).join("")}`:""}
    ${files.length?"":'<p class="meta">Здесь появятся снимки и ссылки из переписки и сделки.</p>'}`;
}
function renderThread({thread,deal}) {
  const campaign=deal.campaign;
  return `<section class="chat-window" data-chat-window>
    <header class="conversation-header">
      <a class="icon-button chat-back" href="#/chat" aria-label="К списку диалогов">${icon("back",{size:23})}</a>
      <a class="conversation-person" href="${peerLink(deal)}">
        ${creator()?profileAvatar({person:{name:"Анна Морозова",id:"anna-morozova"},size:"md"}):peerImage(deal)}
        <span><strong>${e(creator()?"Анна Морозова":peerName(deal))}</strong><small>${e(creator()?"Закупщик · "+campaign.brand:deal.blogger.category+" · "+deal.blogger.city)}</small></span>
      </a>
      ${button("image","Фото и ссылки","data-shared")}
      ${button("more","Меню диалога","data-chat-menu")}
    </header>
    <a class="conversation-deal-bar" href="#/deals/${e(deal.id)}" aria-label="Открыть сделку">
      ${campaignThumbnail({campaign,className:"conversation-campaign-thumb",loading:"eager"})}
      <span><strong>${e(campaign.title)}</strong><small>${money(deal.amount)} · до ${e(formatDate(deal.due))}</small></span>
      ${statusBadge(deal.status)}${icon("chevron",{size:16})}
    </a>
    <div class="chat-messages" data-chat-messages role="log" aria-label="Переписка">${transcript(thread,deal)}</div>
    <form class="chat-compose" data-chat-form data-thread-id="${e(thread.id)}">
      <div class="chat-context" hidden><span></span>${button("close","Отменить","data-cancel-context")}</div>
      <p class="chat-error" hidden role="status"></p>
      ${button("paperclip","Прикрепить фото или ссылку","data-open-attachment")}
      <textarea name="message" rows="1" autocomplete="off" maxlength="4000" placeholder="Сообщение" aria-label="Сообщение" required></textarea>
      <button type="submit" class="send-chat" aria-label="Отправить сообщение">${icon("send",{size:20})}</button>
    </form>
    <dialog id="chat-menu">${dialogHead("Диалог")}
      ${creator()?"":`<a class="chat-option" href="${peerLink(deal)}">${icon("profile")}Профиль автора</a>`}
      <a class="chat-option" href="#/deals/${e(deal.id)}">${icon("deals")}Сделка и условия</a>
      <a class="chat-option" href="#/campaigns/${e(campaign.id)}">${icon("campaigns")}Карточка кампании</a>
      <a class="chat-option" data-compose-plan href="#/ai-manager/${e(campaign.id)}">${icon("reply")}Подготовить сообщение</a>
      <a class="chat-option" href="#/ai" data-ai-campaign="${e(campaign.id)}" data-ai-mode="${creator()?"integration":"brief"}">${icon("ai")}AI-редактор</a>
      ${getState().demoMode?`<button class="chat-option" data-demo-person="${creator()?"buyer":e(deal.bloggerId)}">${icon("swap")}Демо · войти как ${creator()?"закупщик":"блогер"}</button>`:""}
    </dialog>
    <dialog id="chat-shared">${dialogHead("Фото и ссылки")}<div data-file-list></div></dialog>
    <dialog id="chat-actions">${dialogHead("Сообщение")}<p></p>
      <button class="chat-option" data-reply>${icon("reply")}Ответить</button>
      <button class="chat-option" data-copy>${icon("copy")}Скопировать</button>
      <button class="chat-option" data-edit>${icon("edit")}Изменить</button>
      <p role="status"></p>
    </dialog>
    <dialog id="chat-photo-view">${dialogHead("Фотография")}<div data-zoom></div><p></p>
      <a class="text-link" download="vbloge-photo">${icon("down",{size:18})}Скачать фото</a>
    </dialog>
    <dialog id="chat-attachment">${dialogHead("Добавить материал")}
      <label class="photo-input">${icon("image")}Выбрать фото<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-chat-file></label>
      <div data-preview></div><p role="status" data-chat-error></p>
      <form class="form" id="chat-attachment-form">
        <label class="field" data-link-row>Или вставьте ссылку<input id="attachment-url" name="url" type="url" pattern="https?://.*" placeholder="https://..." required></label>
        <label class="field">Подпись · по желанию<input id="attachment-title" name="title" maxlength="240" placeholder="Что на снимке или по ссылке?"></label>
        <p class="meta">Фото и сообщения сохраняются в этом браузере.</p>
        <div class="button-row"><button type="submit" class="btn">Отправить</button><button type="button" class="btn secondary" data-close-attachment>Отмена</button></div>
      </form>
    </dialog>
  </section>`;
}

function bindInbox(threads) {
  const controls=document.querySelector(".inbox");
  const input=controls.querySelector("input");
  const list=controls.querySelector(".conversation-list");
  const buttons=[...controls.querySelectorAll("[data-thread-filter]")];
  const rows=[...list.querySelectorAll("[data-thread-row]")];
  const key=memory();
  let prefs={};
  try {prefs=JSON.parse(sessionStorage.getItem(key)) || {};} catch {}
  input.value=prefs.search || "";
  const remember=()=>sessionStorage.setItem(key,JSON.stringify(prefs));
  function apply() {
    const term=input.value.trim().toLowerCase();
    prefs.search=input.value;
    const filter=prefs.filter || "all";
    buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.threadFilter===filter)));
    rows.forEach((row,i)=>{
      const {thread,deal}=threads[i];
      const draft=localStorage.getItem(draftKey(thread.id));
      const match=!term || [peerName(deal),deal.campaign.title,deal.campaign.brand,draft,...getMessages(thread.id).map(m=>m.text)]
        .some(t=>t?.toLowerCase().includes(term));
      row.hidden=!match || (filter==="unread" && !unreadCount(thread.id)) || (filter==="draft" && !draft) || (filter==="active" && deal.stageIndex>=6);
    });
    controls.querySelector("[data-chat-empty]").hidden=rows.some(r=>!r.hidden);
    remember();
  }
  list.addEventListener("click",event=>{
    const row=event.target.closest("[data-thread-row]");
    const term=input.value.trim().toLowerCase();
    if (!row || !term) return;
    const id=row.dataset.threadRow;
    const match=getMessages(id).findLast(m=>!m.system && m.text?.toLowerCase().includes(term));
    if(match) sessionStorage.setItem("vbloge.jump."+id,match.id);
  });
  input.oninput=apply;
  buttons.forEach(b=>b.onclick=()=>{prefs.filter=b.dataset.threadFilter;apply();});
  controls.querySelector("[data-clear-search]").onclick=()=>{input.value="";prefs.filter="all";apply();};
  apply();
  list.scrollTop=prefs.scroll || 0;
  list.onscroll=()=>{prefs.scroll=list.scrollTop;remember();};
  return apply;
}

export const chatView = {
  title:"Чат",
  render({params}) {
    const threads=getState().chatThreads.map(thread=>({thread,deal:enrichDeal(getDeal(thread.dealId))}))
      .filter(({deal})=>deal?.campaign && deal.blogger && (!creator() || deal.bloggerId===demoCreatorId));
    const selected=params.id?threads.find(t=>t.thread.id===params.id):threads[0];
    if (!selected) return `<section class="page product-section"><h1>${params.id?"Диалог недоступен":"Переписок пока нет"}</h1>
      <p>${params.id?"Этот чат не найден или относится к другому участнику.":"После принятия предложения появится чат по сделке."}</p>
      <a class="btn" href="${params.id?"#/chat":creator()?"#/marketplace":"#/bloggers"}">${params.id?"Мои диалоги":creator()?"Найти рекламу":"Подобрать блогера"}</a></section>`;
    if (params.id && unreadCount(params.id)) readConversation(params.id);
    return `<div class="messenger ${params.id?"thread-open":"thread-list"}">
      ${inbox(threads,selected.thread.id)}${renderThread(selected)}
    </div>`;
  },
  mount() {
    const windowNode=document.querySelector("[data-chat-window]");
    if (!windowNode) return;
    const threads=[...document.querySelectorAll("[data-thread-row]")].map(row=>{
      const thread=getChat(row.dataset.threadRow);
      return {thread,deal:enrichDeal(getDeal(thread.dealId))};
    });
    const filter=bindInbox(threads);
    const chatForm=windowNode.querySelector("[data-chat-form]");
    const thread=getChat(chatForm.dataset.threadId);
    const deal=enrichDeal(getDeal(thread.dealId));
    const list=windowNode.querySelector("[data-chat-messages]");
    const input=chatForm.elements.message;
    const key=draftKey(thread.id);
    const context=chatForm.querySelector(".chat-context");
    const errorText=chatForm.querySelector(".chat-error");
    const actions=windowNode.querySelector("#chat-actions");
    const shared=windowNode.querySelector("#chat-shared");
    const photoViewer=windowNode.querySelector("#chat-photo-view");
    const row=[...document.querySelectorAll("[data-thread-row]")].find(r=>r.dataset.threadRow===thread.id);
    const markRead=()=>{
      if (!unreadCount(thread.id)) return;
      readConversation(thread.id);
      row.querySelector(".unread-badge")?.remove();
      const count=threads.filter(t=>unreadCount(t.thread.id)).length;
      document.querySelector("[data-thread-filter=unread]").textContent=count?"Новые · "+count:"Новые";
      filter();
    };
    windowNode.addEventListener("pointerdown",markRead,{once:true});
    windowNode.addEventListener("focusin",markRead,{once:true});
    const find=id=>getMessages(thread.id).find(m=>m.id===id);
    let selected=null,reply=null,editing=null;
    const scrollLatest=()=>{list.scrollTop=list.scrollHeight;};
    let followLatest=true;
    list.addEventListener("scroll",()=>{
      followLatest=list.scrollHeight-list.clientHeight-list.scrollTop<35;
    },{passive:true});
    const observer=new ResizeObserver(()=>{if(followLatest)scrollLatest();});
    observer.observe(list);
    window.vblogeShellController?.signal.addEventListener("abort",()=>observer.disconnect(),{once:true});
    const resize=()=>{
      input.style.height="auto";
      input.style.height=Math.min(116,input.scrollHeight+2)+"px";
      chatForm.querySelector("[type=submit]").disabled=!input.value.trim();
    };
    function feedback(text) {
      errorText.hidden=!text;
      errorText.textContent=text;
    }
    function refreshRow() {
      const draft=localStorage.getItem(key);
      const last=getMessages(thread.id).at(-1);
      const preview=row.querySelector(".thread-preview");
      preview.textContent=draft?"Черновик · "+draft:((last && mine(last))?"Вы · ":"")+(last?.text || "");
      row.querySelector("time").textContent=shortTime(last);
      filter();
    }
    function refreshContext() {
      context.hidden=!editing && !reply;
      context.querySelector("span").textContent=editing?"Изменение сообщения":reply?"Ответ · "+excerpt(reply):"";
      chatForm.querySelector("[data-open-attachment]").disabled=!!editing;
      resize();
    }
    function resetMode() {
      if (editing) input.value=localStorage.getItem(key) || "";
      editing=null;
      reply=null;
      refreshContext();
    }
    input.value=localStorage.getItem(key) || "";
    input.addEventListener("input",()=>{
      resize();
      if (!editing) {
        try {
          if (input.value) localStorage.setItem(key,input.value);
          else localStorage.removeItem(key);
          refreshRow();
          feedback("");
        } catch(err) {feedback(storageMessage(err));}
      }
    });
    input.onkeydown=event=>{
      if (event.key==="Escape") resetMode();
      if (event.key==="Enter" && !event.shiftKey && !event.isComposing && !matchMedia("(pointer:coarse)").matches) {
        event.preventDefault();
        if(input.value.trim())chatForm.requestSubmit();
      }
    };
    function jump(id) {
      const original=[...list.children].find(el=>el.dataset.message===id);
      if (!original) return scrollLatest();
      original.scrollIntoView({block:"center"});
      original.classList.add("found-message");
      setTimeout(()=>original.classList.remove("found-message"),1600);
    }
    const positionKey="vbloge.jump."+thread.id;
    const target=sessionStorage.getItem(positionKey);
    sessionStorage.removeItem(positionKey);
    requestAnimationFrame(()=>{resize();if (!target) scrollLatest();});
    document.fonts.ready.then(()=>requestAnimationFrame(()=>target?jump(target):scrollLatest()));
    input.addEventListener("focus",()=>requestAnimationFrame(scrollLatest));
    windowNode.querySelector("[data-chat-menu]").onclick=()=>windowNode.querySelector("#chat-menu").showModal();
    windowNode.querySelector("[data-compose-plan]").onclick=()=>{
      sessionStorage.setItem("vbloge.planMessage",thread.id);
    };
    windowNode.querySelector("[data-shared]").onclick=()=>{
      shared.querySelector("[data-file-list]").innerHTML=sharedFiles(thread);
      shared.showModal();
    };
    chatForm.querySelector("[data-cancel-context]").onclick=resetMode;
    windowNode.addEventListener("click",event=>{
      const target=event.target.closest("button");
      if (!target) return;
      const data=target.dataset;
      if (data.quote) jump(data.quote);
      if (data.chatPhoto) {
        const current=find(data.chatPhoto);
        const image=new Image();
        image.src=photoSource(current.attachment,960);
        image.alt=current.text;
        photoViewer.querySelector("[data-zoom]").replaceChildren(image);
        photoViewer.querySelector("[download]").href=image.src;
        photoViewer.querySelector("p").textContent=current.text;
        photoViewer.showModal();
      }
      if (data.actions) {
        selected=find(data.actions);
        actions.querySelector("p").textContent=excerpt(selected);
        actions.querySelector("[role=status]").textContent="";
        actions.querySelector("[data-edit]").hidden=!mine(selected)||!selected.editable || !!selected.attachment;
        actions.showModal();
      }
    });
    actions.querySelector("[data-copy]").onclick=async()=>{
      try {
        await navigator.clipboard.writeText(selected.attachment?.url || selected.text);
        actions.close();
        feedback("Скопировано");
        setTimeout(()=>feedback(""),1600);
      } catch {
        actions.querySelector("p").textContent=selected.attachment?.url || selected.text;
        actions.querySelector("[role=status]").textContent="Выделите текст и скопируйте вручную.";
      }
    };
    actions.querySelector("[data-reply]").onclick=()=>{
      actions.close();resetMode();reply=selected;refreshContext();input.focus();
    };
    actions.querySelector("[data-edit]").onclick=()=>{
      actions.close();resetMode();editing=selected;input.value=editing.text;refreshContext();input.focus();
    };
    function send(text,attachment) {
      if(editing) reviseMessage(thread.id,editing.id,text);
      else {
        const now=new Date();
        addMessage(thread.id,{id:"msg-"+crypto.randomUUID(),text,attachment,editable:true,replyTo:reply?.id,
          createdAt:now.toISOString(),time:now.toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})});
      }
      list.innerHTML=transcript(thread,deal);
      row.querySelector(".unread-badge")?.remove();
      if (!editing) row.parentElement.prepend(row);
      feedback("");
      scrollLatest();
      refreshRow();
    }

    const attachment = document.querySelector("#chat-attachment");
    const fileInput = attachment.querySelector("[data-chat-file]");
    const preview = new Image();
    preview.className="photo-preview";
    preview.alt="Предпросмотр";
    const error = attachment.querySelector("[data-chat-error]");
    const fileForm = attachment.querySelector("#chat-attachment-form");
    const submit = fileForm.querySelector("[type=submit]");
    const url = fileForm.elements.url;
    const title = fileForm.elements.title;
    const resetFile = () => {
      fileForm.reset();
      title.placeholder="Что на снимке или по ссылке?";
      fileInput.value="";
      preview.remove();
      preview.removeAttribute("src");
      preview.hidden=true;
      error.textContent="";
      attachment.querySelector("[data-link-row]").hidden=false;
      url.disabled=false;
      submit.disabled=false;
    };
    document.querySelector("[data-open-attachment]").addEventListener("click",()=>{resetFile(); attachment.showModal();});
    attachment.addEventListener("close",resetFile);
    document.querySelector("[data-close-attachment]").addEventListener("click",()=>attachment.close());
    fileInput.addEventListener("change",async()=>{
      const file = fileInput.files[0];
      if (!file) return;
      submit.disabled=true;
      try {
        const data = await localPhoto(file);
        if (!attachment.open || fileInput.files[0]!==file) return;
        error.textContent="";
        attachment.querySelector("[data-preview]").replaceChildren(preview);
        preview.src=data;
        preview.hidden=false;
        url.disabled=true;
        attachment.querySelector("[data-link-row]").hidden=true;
        if (!title.value.trim()) title.placeholder="Что на фото?";
      } catch(err) {resetFile();error.textContent=storageMessage(err);}
      finally {if (fileInput.files[0]===file) submit.disabled=false;}
    });
    fileForm.addEventListener("submit",event=>{
      event.preventDefault();
      if (submit.disabled) return;
      try {
        if (preview.hidden && !safeLink(url.value)) throw new Error("Укажите ссылку на сайт с http или https.");
        const file = preview.hidden ? {url:safeLink(url.value)} : {image:preview.src};
        const label=title.value.trim() || (file.url ? new URL(file.url).hostname : "Фотография");
        send(label,{...file,title:label});
        resetMode(); attachment.close();
      } catch(err) {error.textContent=storageMessage(err);}
    });
    chatForm.addEventListener("submit",event=>{
      event.preventDefault();
      if (!input.value.trim()) return;
      try {
        send(input.value.trim());
        if (!editing) {
          localStorage.removeItem(key);
          input.value="";
        }
        resetMode();refreshRow();
        input.focus();
      } catch(err) {
        input.setCustomValidity(storageMessage(err));
        input.reportValidity();
        input.addEventListener("input",()=>input.setCustomValidity(""),{once:true});
      }
    });
  },
};
