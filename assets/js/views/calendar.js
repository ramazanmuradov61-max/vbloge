import { demoCreatorId, getBlogger, getState, setState } from "../store.js";
import { escapeHtml as e, formatDate, pageHeader, statusBadge } from "../components/ui.js";
import { icon } from "../components/icons.js";
import { campaignThumbnail, bindMediaFallbacks } from "../components/premium.js";

const iso = date => [date.getFullYear(),date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,"0")).join("-");
const events = () => {
  const state = getState();
  return state.deals.filter(d => d.stageIndex<6 && (state.currentRole!=="blogger" || d.bloggerId===demoCreatorId))
    .map(d => ({...d,campaign:state.campaigns.find(c=>c.id===d.campaignId)}))
    .sort((a,b)=>String(a.due).localeCompare(String(b.due)));
};

const schedule = (month,day="") => {
  const now=iso(new Date()), prefix=iso(month).slice(0,7);
  const items=events();
  const dates=new Set(items.map(d=>d.due));
  const rows=items.filter(d=>day ? d.due===day : String(d.due).startsWith(prefix));
  const count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const label=month.toLocaleDateString("ru-RU",{year:"numeric",month:"long"});
  return `<section class="calendar-picker">
    <header class="section-title">
      <button class="icon-button" data-month="-1" aria-label="Предыдущий месяц">${icon("back")}</button>
      <h2>${label}</h2>
      <button class="icon-button" data-month="1" aria-label="Следующий месяц">${icon("chevron")}</button>
    </header>
    <div class="calendar-grid">
      ${["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map(text=>`<small>${text}</small>`).join("")}
      ${Array.from({length:count},(_,i)=>{
        const date=prefix+"-"+String(i+1).padStart(2,"0");
        const active=dates.has(date);
        const first=i===0?`style="grid-column:${(month.getDay()+6)%7+1}"`:"";
        return `<button type="button" class="day ${active?"has-event":""}" data-day="${date}" ${first}
          aria-label="${formatDate(date)}${active?", есть размещения":""}" aria-pressed="${day===date}" ${now===date?'aria-current="date"':""}>${i+1}</button>`;
      }).join("")}
    </div>
    <footer><span>Есть размещения</span><button type="button" class="text-link" data-today>Сегодня</button></footer>
  </section>
  <section class="calendar-agenda">
    <header class="section-title"><h2>${day?formatDate(day):"План на месяц"}</h2>${day?'<button type="button" class="text-link" data-full-month>Весь месяц</button>':`<span class="meta">${rows.length}</span>`}</header>
    ${rows.map(deal=>`<a class="calendar-event-row" href="#/deals/${e(deal.id)}">
      ${campaignThumbnail({campaign:deal.campaign,className:"agenda-cover"})}
      <span><strong>${e(deal.campaign?.title || "Размещение")}</strong><small>${e(getBlogger(deal.bloggerId)?.displayName || deal.campaign?.brand)} · ${e(formatDate(deal.due))}</small>${statusBadge(deal.status)}</span>
      ${icon("chevron",{size:18})}</a>`).join("") ||
      `<p class="meta">На ${day?"этот день":"этот месяц"} размещений пока нет.</p><a class="btn secondary" href="#/deals">Мои сделки</a>`}
  </section>`;
};

const initialMonth=()=>{
  const now=iso(new Date());
  const first=events().find(d=>d.due>=now && /^\d{4}-\d{2}-\d{2}$/.test(d.due));
  return new Date((first?.due || now).slice(0,7)+"-01T12:00:00");
};

export const calendarView = {
  title:"Календарь",
  render() {
    const creator=getState().currentRole==="blogger" && getBlogger(demoCreatorId);
    return `<section class="page calendar-page">
      ${pageHeader({title:"Календарь",lead:"Сроки публикаций по сделкам"})}
      <div class="calendar-board">${schedule(initialMonth())}</div>
      ${creator ? `<section class="card pad"><h2>Моя доступность</h2>
        <p class="lead">Заказчики увидят в профиле, когда вы готовы начать.</p>
        <form id="availability-form" class="form"><label for="availability">Готовы к работе с</label>
        <input id="availability" name="availableFrom" type="date" value="${e(creator.availableFrom || "")}" required />
        <button class="btn" type="submit">Обновить календарь</button><p role="status" data-availability-status></p></form></section>`:""}
    </section>`;
  },
  mount() {
    let month=initialMonth(),day="";
    const board=document.querySelector(".calendar-board");
    board.addEventListener("click",event=>{
      const button=event.target.closest("button");
      if (!button) return;
      const data=button.dataset;
      if (data.month) {month.setMonth(month.getMonth()+Number(data.month));day="";}
      if (data.day) day=day===data.day?"":data.day;
      if ("today" in data) {day=iso(new Date());month=new Date(day.slice(0,7)+"-01T12:00:00");}
      if ("fullMonth" in data) day="";
      board.innerHTML=schedule(month,day);
      bindMediaFallbacks(board);
      const next=data.month?`[data-month="${data.month}"]`:`[data-day="${data.day || day || iso(month)}"]`;
      board.querySelector(next)?.focus({preventScroll:true});
    });
    document.querySelector("#availability-form")?.addEventListener("submit",event=>{
      event.preventDefault();
      const availableFrom=event.target.elements.availableFrom.value;
      setState({bloggers:getState().bloggers.map(b=>b.id===demoCreatorId ? {...b,availableFrom} : b)});
      document.querySelector("[data-availability-status]").textContent="Доступность обновлена";
    });
  },
};
